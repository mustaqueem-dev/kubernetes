import { NextFunction, Request, Response } from 'express';
import { logger } from '../utils/logger';

const PROBE_PATHS = new Set(['/healthz', '/readyz', '/startup']);

export function requestLogger(req: Request, res: Response, next: NextFunction): void {
  const start = Date.now();

  res.on('finish', () => {
    const durationMs = Date.now() - start;
    const isProbe = PROBE_PATHS.has(req.path);
    const level = isProbe ? 'debug' : 'info';

    logger[level]('HTTP request completed', {
      method: req.method,
      path: req.path,
      statusCode: res.statusCode,
      durationMs,
    });
  });

  next();
}
