import { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { ExecutionRejectedError } from '../modules/agents/executionAgent';
import { AuthError } from '../modules/auth/authService';

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof ZodError) {
    res.status(400).json({
      error: 'VALIDATION_ERROR',
      message: 'Invalid request payload',
      details: err.flatten(),
    });
    return;
  }

  if (err instanceof AuthError) {
    res.status(err.statusCode).json({
      error: err.code,
      message: err.message,
    });
    return;
  }

  if (err instanceof ExecutionRejectedError) {
    res.status(403).json({
      error: err.code,
      message: err.message,
    });
    return;
  }

  const message = err instanceof Error ? err.message : 'Internal server error';
  const status = message.toLowerCase().includes('not found') ? 404 : 500;
  res.status(status).json({
    error: status === 404 ? 'NOT_FOUND' : 'INTERNAL_ERROR',
    message,
  });
}
