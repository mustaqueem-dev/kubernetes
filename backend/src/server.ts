import { createApp } from './app';
import { RedisTodoCache } from './cache/todo-cache';
import { env } from './config/env';
import { runMigrations } from './db/migrations';
import { createPgPool } from './db/pool';
import { PostgresTodoRepository } from './repositories/postgres-todo.repository';
import { logger } from './utils/logger';

const pgPool = createPgPool();
const todoRepository = new PostgresTodoRepository(pgPool);
const todoCache = new RedisTodoCache();

const { app, healthService } = createApp({
  todoRepository,
  todoCache,
  markStarted: false,
});

const server = app.listen(env.PORT, () => {
  logger.info('HTTP server listening', {
    port: env.PORT,
    nodeEnv: env.NODE_ENV,
    logLevel: env.LOG_LEVEL,
  });
});

let isShuttingDown = false;

async function initializeDependencies(): Promise<void> {
  const retryDelayMs = 3000;

  while (!isShuttingDown) {
    try {
      await runMigrations(pgPool);
      await todoCache.connect();
      healthService.markStarted();
      logger.info('Backend dependencies initialized and ready', {
        pgHost: env.PGHOST,
        pgDatabase: env.PGDATABASE,
        redisHost: env.REDIS_HOST,
      });
      return;
    } catch (err) {
      logger.error('Failed to initialize PostgreSQL; retrying', {
        error: err instanceof Error ? err.message : String(err),
        retryDelayMs,
      });
      await new Promise((resolve) => setTimeout(resolve, retryDelayMs));
    }
  }
}

void initializeDependencies();

function shutdown(signal: NodeJS.Signals): void {
  if (isShuttingDown) {
    return;
  }
  isShuttingDown = true;

  logger.info('Shutdown signal received, starting graceful shutdown', {
    signal,
    timeoutMs: env.SHUTDOWN_TIMEOUT_MS,
  });

  // Immediately fail readiness probes so Kubernetes stops routing new traffic
  healthService.markShuttingDown();

  const forceExitTimer = setTimeout(() => {
    logger.error('Graceful shutdown timed out, forcing process exit', {
      timeoutMs: env.SHUTDOWN_TIMEOUT_MS,
    });
    process.exit(1);
  }, env.SHUTDOWN_TIMEOUT_MS);

  forceExitTimer.unref();

  server.close(async (err) => {
    if (err) {
      logger.error('Error while closing HTTP server', { error: err.message });
    }

    try {
      await todoCache.close();
      await pgPool.end();
      logger.info('Database pool and Redis cache closed cleanly, exiting');
    } catch (cleanupErr) {
      logger.error('Error closing backend dependencies', {
        error: cleanupErr instanceof Error ? cleanupErr.message : String(cleanupErr),
      });
      clearTimeout(forceExitTimer);
      process.exit(1);
    }

    clearTimeout(forceExitTimer);
    process.exit(err ? 1 : 0);
  });
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

process.on('unhandledRejection', (reason) => {
  logger.error('Unhandled promise rejection', {
    reason: reason instanceof Error ? reason.message : String(reason),
  });
});

process.on('uncaughtException', (err) => {
  logger.error('Uncaught exception, shutting down', { error: err.message });
  shutdown('SIGTERM');
});
