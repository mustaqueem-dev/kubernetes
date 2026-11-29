import { Router } from 'express';
import { HealthController } from '../controllers/health.controller';

export function createHealthRouter(controller: HealthController): Router {
  const router = Router();

  router.get('/healthz', controller.liveness);
  router.get('/readyz', controller.readiness);
  router.get('/startup', controller.startup);

  return router;
}
