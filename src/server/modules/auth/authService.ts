import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { createHash, randomUUID } from 'crypto';
import { getEnv } from '../../config/env';
import { RefreshTokenModel, UserDoc, UserModel } from '../../db/models';

export interface AccessTokenPayload {
  sub: string;
  email: string;
  role: 'DEMO' | 'USER';
  fullName: string;
  type: 'access';
}

export interface RefreshTokenPayload {
  sub: string;
  tokenId: string;
  type: 'refresh';
}

export class AuthError extends Error {
  constructor(
    public readonly statusCode: number,
    public readonly code: string,
    message: string
  ) {
    super(message);
    this.name = 'AuthError';
  }
}

function hashToken(raw: string): string {
  return createHash('sha256').update(raw).digest('hex');
}

function sanitizeUser(user: UserDoc | any) {
  return {
    userId: user.userId,
    fullName: user.fullName,
    email: user.email,
    role: user.role,
    themePreference: user.themePreference ?? 'light',
    savedWatchlistClientIds: user.savedWatchlistClientIds ?? [],
    createdAt: user.createdAt,
  };
}

export class AuthService {
  async ensureDemoUserSeeded() {
    const env = getEnv();
    const email = env.DEMO_USER_EMAIL.toLowerCase();
    const existing = await UserModel.findOne({
      $or: [{ email }, { userId: 'USR-DEMO-001' }],
    });
    if (existing) {
      if (existing.fullName === 'PortfoPilot Demo Portfolio Manager') {
        existing.fullName = 'VYSE Demo Portfolio Manager';
        await existing.save();
      }
      return sanitizeUser(existing.toObject());
    }

    const passwordHash = await bcrypt.hash(env.DEMO_USER_PASSWORD, 10);
    const created = await UserModel.create({
      userId: 'USR-DEMO-001',
      fullName: 'VYSE Demo Portfolio Manager',
      email,
      passwordHash,
      role: 'DEMO',
      themePreference: 'light',
      savedWatchlistClientIds: ['CLI-001', 'CLI-002', 'CLI-003', 'CLI-005'],
    });
    return sanitizeUser(created);
  }

  async register(input: { fullName: string; email: string; password: string }) {
    const email = input.email.trim().toLowerCase();
    const existing = await UserModel.findOne({ email }).lean();
    if (existing) {
      throw new AuthError(409, 'EMAIL_EXISTS', 'An account with this email already exists');
    }

    const passwordHash = await bcrypt.hash(input.password, 10);
    const userId = `USR-${randomUUID().slice(0, 10).toUpperCase()}`;

    const user = await UserModel.create({
      userId,
      fullName: input.fullName.trim(),
      email,
      passwordHash,
      role: 'USER',
      themePreference: 'light',
      savedWatchlistClientIds: [],
    });

    const tokens = await this.issueSessionTokens(user);
    return { user: sanitizeUser(user), ...tokens };
  }

  async login(input: { email: string; password: string }) {
    const email = input.email.trim().toLowerCase();
    const user = await UserModel.findOne({ email });
    if (!user) {
      throw new AuthError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
    }

    const valid = await bcrypt.compare(input.password, user.passwordHash);
    if (!valid) {
      throw new AuthError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
    }

    const tokens = await this.issueSessionTokens(user);
    return { user: sanitizeUser(user), ...tokens };
  }

  async loginDemo() {
    await this.ensureDemoUserSeeded();
    const env = getEnv();
    const user = await UserModel.findOne({ email: env.DEMO_USER_EMAIL.toLowerCase() });
    if (!user) {
      throw new AuthError(500, 'DEMO_UNAVAILABLE', 'Demo account could not be initialized');
    }
    const tokens = await this.issueSessionTokens(user);
    return { user: sanitizeUser(user), ...tokens };
  }

  async refresh(rawRefreshToken: string) {
    if (!rawRefreshToken) {
      throw new AuthError(401, 'MISSING_REFRESH_TOKEN', 'Refresh token required');
    }
    const env = getEnv();
    let decoded: RefreshTokenPayload;
    try {
      decoded = jwt.verify(rawRefreshToken, env.JWT_REFRESH_SECRET) as RefreshTokenPayload;
    } catch {
      throw new AuthError(401, 'INVALID_REFRESH_TOKEN', 'Refresh token expired or invalid');
    }

    if (decoded.type !== 'refresh') {
      throw new AuthError(401, 'INVALID_TOKEN_TYPE', 'Invalid refresh token type');
    }

    const tokenHash = hashToken(rawRefreshToken);
    const record = await RefreshTokenModel.findOne({
      tokenId: decoded.tokenId,
      tokenHash,
    });

    if (!record) {
      throw new AuthError(401, 'REFRESH_NOT_FOUND', 'Refresh session not found');
    }

    // Reuse detection: if a revoked token is presented again, revoke all active tokens for that user
    if (record.revokedAt) {
      await RefreshTokenModel.updateMany(
        { userId: record.userId, revokedAt: null },
        { $set: { revokedAt: new Date() } }
      );
      throw new AuthError(401, 'REFRESH_REUSE_DETECTED', 'Session invalidated due to token reuse');
    }

    if (record.expiresAt.getTime() <= Date.now()) {
      throw new AuthError(401, 'REFRESH_EXPIRED', 'Refresh token has expired');
    }

    const user = await UserModel.findOne({ userId: record.userId });
    if (!user) {
      throw new AuthError(401, 'USER_NOT_FOUND', 'Account no longer exists');
    }

    const nextTokens = await this.issueSessionTokens(user);
    record.revokedAt = new Date();
    record.replacedByTokenId = nextTokens.refreshTokenId;
    await record.save();

    return { user: sanitizeUser(user), ...nextTokens };
  }

  async logout(rawRefreshToken?: string) {
    if (!rawRefreshToken) return;
    const tokenHash = hashToken(rawRefreshToken);
    await RefreshTokenModel.updateOne(
      { tokenHash, revokedAt: null },
      { $set: { revokedAt: new Date() } }
    );
  }

  async getProfile(userId: string) {
    const user = await UserModel.findOne({ userId }).lean();
    if (!user) {
      throw new AuthError(404, 'USER_NOT_FOUND', 'User not found');
    }
    return sanitizeUser(user);
  }

  verifyAccessToken(token: string): AccessTokenPayload {
    const env = getEnv();
    try {
      const payload = jwt.verify(token, env.JWT_ACCESS_SECRET) as AccessTokenPayload;
      if (payload.type !== 'access' || !payload.sub) {
        throw new AuthError(401, 'INVALID_TOKEN', 'Invalid access token');
      }
      return payload;
    } catch (err) {
      if (err instanceof AuthError) throw err;
      throw new AuthError(401, 'TOKEN_EXPIRED_OR_INVALID', 'Access token expired or invalid');
    }
  }

  private async issueSessionTokens(user: UserDoc) {
    const env = getEnv();
    const accessPayload: AccessTokenPayload = {
      sub: user.userId,
      email: user.email,
      role: user.role,
      fullName: user.fullName,
      type: 'access',
    };

    const accessToken = jwt.sign(accessPayload, env.JWT_ACCESS_SECRET, {
      expiresIn: env.JWT_ACCESS_EXPIRES_IN as jwt.SignOptions['expiresIn'],
    });

    const refreshTokenId = `RT-${randomUUID()}`;
    const refreshPayload: RefreshTokenPayload = {
      sub: user.userId,
      tokenId: refreshTokenId,
      type: 'refresh',
    };

    const refreshToken = jwt.sign(refreshPayload, env.JWT_REFRESH_SECRET, {
      expiresIn: env.JWT_REFRESH_EXPIRES_IN as jwt.SignOptions['expiresIn'],
    });

    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    await RefreshTokenModel.create({
      tokenId: refreshTokenId,
      userId: user.userId,
      tokenHash: hashToken(refreshToken),
      expiresAt,
      revokedAt: null,
    });

    return { accessToken, refreshToken, refreshTokenId };
  }
}

export const authService = new AuthService();
