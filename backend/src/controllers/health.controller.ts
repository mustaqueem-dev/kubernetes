import { NextFunction, Request, Response } from 'express';
import { HealthService } from '../services/health.service';

export class HealthController {
  constructor(private readonly healthService: HealthService) {}

  liveness = (_req: Request, res: Response): void => {
    if (!this.healthService.isLivenessHealthy()) {
      res.status(500).json({ status: 'error' });
      return;
    }
    res.status(200).json({ status: 'ok' });
  };

  readiness = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const result = await this.healthService.checkReadiness();
      const statusCode = result.status === 'ok' ? 200 : 503;
      res.status(statusCode).json(result);
    } catch (err) {
      next(err);
    }
  };

  startup = (_req: Request, res: Response): void => {
    if (!this.healthService.isStartupComplete()) {
      res.status(503).json({ status: 'starting' });
      return;
    }
    res.status(200).json({ status: 'ok' });
  };
}
