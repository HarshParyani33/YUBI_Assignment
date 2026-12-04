import { NextFunction, Request, Response } from 'express';
import { AccessTokenPayload, AuthError, authService } from '../modules/auth/authService';

export interface AuthenticatedRequest extends Request {
  user?: AccessTokenPayload;
}

export function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  const bearer = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : undefined;
  const cookieToken = (req as Request & { cookies?: Record<string, string> }).cookies?.pp_access;
  const token = bearer || cookieToken;

  if (!token) {
    res.status(401).json({
      error: 'UNAUTHORIZED',
      message: 'Authentication required. Please sign in to access PortfoPilot.',
    });
    return;
  }

  try {
    req.user = authService.verifyAccessToken(token);
    next();
  } catch (err) {
    if (err instanceof AuthError) {
      res.status(err.statusCode).json({ error: err.code, message: err.message });
      return;
    }
    res.status(401).json({ error: 'UNAUTHORIZED', message: 'Invalid or expired token' });
  }
}
