import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app';
import { InMemoryTodoRepository } from '../src/repositories/in-memory-todo.repository';

describe('Kubernetes Probe Endpoints', () => {
  it('GET /healthz returns 200 when process is healthy', async () => {
    const { app } = createApp();
    const res = await request(app).get('/healthz');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });

  it('GET /healthz remains 200 even if repository dependency fails', async () => {
    const repo = new InMemoryTodoRepository();
    vi.spyOn(repo, 'ping').mockResolvedValue(false);

    const { app } = createApp({ todoRepository: repo });
    const livenessRes = await request(app).get('/healthz');
    const readinessRes = await request(app).get('/readyz');

    expect(livenessRes.status).toBe(200);
    expect(readinessRes.status).toBe(503);
    expect(readinessRes.body.status).toBe('unavailable');
  });

  it('GET /startup returns 503 before startup completes and 200 afterwards', async () => {
    const { app, healthService } = createApp({ markStarted: false });

    const beforeRes = await request(app).get('/startup');
    expect(beforeRes.status).toBe(503);

    healthService.markStarted();

    const afterRes = await request(app).get('/startup');
    expect(afterRes.status).toBe(200);
    expect(afterRes.body).toEqual({ status: 'ok' });
  });

  it('GET /readyz returns 200 when ready and 503 during graceful shutdown', async () => {
    const { app, healthService } = createApp();

    const readyRes = await request(app).get('/readyz');
    expect(readyRes.status).toBe(200);
    expect(readyRes.body.status).toBe('ok');

    healthService.markShuttingDown();

    const shutdownRes = await request(app).get('/readyz');
    expect(shutdownRes.status).toBe(503);
    expect(shutdownRes.body.status).toBe('unavailable');
  });
});
