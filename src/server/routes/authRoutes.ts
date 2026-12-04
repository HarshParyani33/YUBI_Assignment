import { Router, Response } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { authService } from '../modules/auth/authService';
import { AuthenticatedRequest, requireAuth } from '../middleware/authMiddleware';
import { getEnv } from '../config/env';

export const authRouter = Router();

const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: () => (getEnv().NODE_ENV === 'test' ? 500 : 30),
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'RATE_LIMITED',
    message: 'Too many authentication attempts. Please wait 15 minutes and try again.',
  },
});

function setAuthCookies(req: AuthenticatedRequest, res: Response, accessToken: string, refreshToken: string) {
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
  res.cookie('pp_refresh', refreshToken, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isHttps,
    path: '/api/auth',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
  res.cookie('pp_access', accessToken, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isHttps,
    path: '/api',
    maxAge: 15 * 60 * 1000,
  });
}

function clearAuthCookies(res: Response) {
  res.clearCookie('pp_refresh', { path: '/api/auth' });
  res.clearCookie('pp_access', { path: '/api' });
}

const RegisterSchema = z
  .object({
    fullName: z.string().trim().min(2, 'Full name must be at least 2 characters').max(80),
    email: z.string().trim().email('Valid email address required'),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .max(128),
    confirmPassword: z.string(),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

const LoginSchema = z.object({
  email: z.string().trim().email('Valid email address required'),
  password: z.string().min(1, 'Password is required'),
});

authRouter.post('/register', authRateLimiter, async (req, res, next) => {
  try {
    const parsed = RegisterSchema.parse(req.body);
    const result = await authService.register({
      fullName: parsed.fullName,
      email: parsed.email,
      password: parsed.password,
    });
    setAuthCookies(req, res, result.accessToken, result.refreshToken);
    res.status(201).json({
      user: result.user,
      accessToken: result.accessToken,
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/login', authRateLimiter, async (req, res, next) => {
  try {
    const parsed = LoginSchema.parse(req.body);
    const result = await authService.login(parsed);
    setAuthCookies(req, res, result.accessToken, result.refreshToken);
    res.json({
      user: result.user,
      accessToken: result.accessToken,
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/demo', authRateLimiter, async (req, res, next) => {
  try {
    const result = await authService.loginDemo();
    setAuthCookies(req, res, result.accessToken, result.refreshToken);
    res.json({
      user: result.user,
      accessToken: result.accessToken,
      demoNotice: 'Authenticated as demonstration-only user with synthetic dataset access.',
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/refresh', async (req, res, next) => {
  try {
    const rawRefresh =
      (req as AuthenticatedRequest & { cookies?: Record<string, string> }).cookies?.pp_refresh ||
      (typeof req.body?.refreshToken === 'string' ? req.body.refreshToken : '');
    const result = await authService.refresh(rawRefresh);
    setAuthCookies(req, res, result.accessToken, result.refreshToken);
    res.json({
      user: result.user,
      accessToken: result.accessToken,
    });
  } catch (err) {
    clearAuthCookies(res);
    next(err);
  }
});

authRouter.post('/logout', async (req, res, next) => {
  try {
    const rawRefresh = (req as AuthenticatedRequest & { cookies?: Record<string, string> })
      .cookies?.pp_refresh;
    await authService.logout(rawRefresh);
    clearAuthCookies(res);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

authRouter.get('/session', async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const cookies = (req as AuthenticatedRequest & { cookies?: Record<string, string> }).cookies;

  // 1. Prefer verifying existing short-lived access cookie without rotating refresh token
  if (cookies?.pp_access) {
    try {
      const payload = authService.verifyAccessToken(cookies.pp_access);
      const user = await authService.getProfile(payload.sub);
      res.json({
        authenticated: true,
        user,
        accessToken: cookies.pp_access,
      });
      return;
    } catch {
      // Access token expired/invalid -> fall through to refresh token
    }
  }

  // 2. Fallback to HttpOnly refresh cookie rotation
  const rawRefresh = cookies?.pp_refresh;
  if (!rawRefresh) {
    res.json({ authenticated: false, user: null, accessToken: null });
    return;
  }
  try {
    const result = await authService.refresh(rawRefresh);
    setAuthCookies(req, res, result.accessToken, result.refreshToken);
    res.json({
      authenticated: true,
      user: result.user,
      accessToken: result.accessToken,
    });
  } catch {
    clearAuthCookies(res);
    res.json({ authenticated: false, user: null, accessToken: null });
  }
});

authRouter.get('/me', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const user = await authService.getProfile(req.user!.sub);
    res.json({ user });
  } catch (err) {
    next(err);
  }
});
