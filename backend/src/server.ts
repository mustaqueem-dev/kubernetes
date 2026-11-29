import { createApp } from './app';
import { env } from './config/env';
import { logger } from './utils/logger';

const { app, healthService } = createApp({ markStarted: false });

const server = app.listen(env.PORT, () => {
  healthService.markStarted();
  logger.info('Backend server started', {
    port: env.PORT,
    nodeEnv: env.NODE_ENV,
    logLevel: env.LOG_LEVEL,
  });
});

let isShuttingDown = false;

function shutdown(signal: NodeJS.Signals): void {
  if (isShuttingDown) {
    return;
  }
  isShuttingDown = true;

  logger.info('Shutdown signal received, starting graceful shutdown', {
    signal,
    timeoutMs: env.SHUTDOWN_TIMEOUT_MS,
  });

  // Immediately fail readiness probes so orchestrators stop routing new traffic
  healthService.markShuttingDown();

  const forceExitTimer = setTimeout(() => {
    logger.error('Graceful shutdown timed out, forcing process exit', {
      timeoutMs: env.SHUTDOWN_TIMEOUT_MS,
    });
    process.exit(1);
  }, env.SHUTDOWN_TIMEOUT_MS);

  forceExitTimer.unref();

  server.close((err) => {
    clearTimeout(forceExitTimer);
    if (err) {
      logger.error('Error while closing HTTP server', { error: err.message });
      process.exit(1);
    }

    logger.info('HTTP server closed cleanly, exiting');
    process.exit(0);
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
