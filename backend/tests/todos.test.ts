import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app';
import { TodoRepository } from '../src/repositories/todo.repository';

describe('Todo API (/api/todos)', () => {
  it('returns an empty list initially', async () => {
    const { app } = createApp();
    const res = await request(app).get('/api/todos');

    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });

  it('creates, retrieves, updates, and deletes a todo', async () => {
    const { app } = createApp();

    // Create
    const createRes = await request(app).post('/api/todos').send({
      title: 'Deploy to Kubernetes',
      description: 'Add probes and resource limits',
    });

    expect(createRes.status).toBe(201);
    expect(createRes.body).toMatchObject({
      title: 'Deploy to Kubernetes',
      description: 'Add probes and resource limits',
      completed: false,
    });
    expect(typeof createRes.body.id).toBe('string');
    expect(typeof createRes.body.createdAt).toBe('string');
    expect(typeof createRes.body.updatedAt).toBe('string');

    const todoId = createRes.body.id as string;

    // List
    const listRes = await request(app).get('/api/todos');
    expect(listRes.status).toBe(200);
    expect(listRes.body).toHaveLength(1);

    // Get by ID
    const getRes = await request(app).get(`/api/todos/${todoId}`);
    expect(getRes.status).toBe(200);
    expect(getRes.body.id).toBe(todoId);

    // Patch
    const patchRes = await request(app).patch(`/api/todos/${todoId}`).send({
      title: 'Deploy to Kubernetes v2',
      completed: true,
    });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body).toMatchObject({
      id: todoId,
      title: 'Deploy to Kubernetes v2',
      completed: true,
    });

    // Delete
    const deleteRes = await request(app).delete(`/api/todos/${todoId}`);
    expect(deleteRes.status).toBe(204);

    // Verify deleted
    const afterDeleteRes = await request(app).get(`/api/todos/${todoId}`);
    expect(afterDeleteRes.status).toBe(404);
  });

  describe('Input validation', () => {
    it('returns 400 when title is missing or empty', async () => {
      const { app } = createApp();

      const emptyTitle = await request(app).post('/api/todos').send({ title: '   ' });
      expect(emptyTitle.status).toBe(400);
      expect(emptyTitle.body.error.code).toBe('VALIDATION_ERROR');

      const missingTitle = await request(app).post('/api/todos').send({});
      expect(missingTitle.status).toBe(400);
      expect(missingTitle.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('returns 400 when title exceeds maximum length', async () => {
      const { app } = createApp();
      const res = await request(app)
        .post('/api/todos')
        .send({ title: 'a'.repeat(121) });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('returns 400 when PATCH body is empty', async () => {
      const { app } = createApp();
      const created = await request(app).post('/api/todos').send({ title: 'Valid' });

      const res = await request(app).patch(`/api/todos/${created.body.id}`).send({});
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('returns 400 on malformed JSON body', async () => {
      const { app } = createApp();
      const res = await request(app)
        .post('/api/todos')
        .set('Content-Type', 'application/json')
        .send('{"title": ');

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('INVALID_JSON');
    });
  });

  describe('Not-found and error handling', () => {
    it('returns 404 for unknown todo IDs on GET, PATCH, DELETE', async () => {
      const { app } = createApp();

      const getRes = await request(app).get('/api/todos/non-existent');
      expect(getRes.status).toBe(404);
      expect(getRes.body.error.code).toBe('NOT_FOUND');

      const patchRes = await request(app)
        .patch('/api/todos/non-existent')
        .send({ completed: true });
      expect(patchRes.status).toBe(404);

      const deleteRes = await request(app).delete('/api/todos/non-existent');
      expect(deleteRes.status).toBe(404);
    });

    it('returns 404 for unknown routes', async () => {
      const { app } = createApp();
      const res = await request(app).get('/api/unknown');

      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('NOT_FOUND');
    });

    it('returns 500 without leaking internal error details on unexpected failure', async () => {
      const failingRepo: TodoRepository = {
        findAll: vi.fn().mockRejectedValue(new Error('Sensitive internal DB string')),
        findById: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
        ping: vi.fn().mockResolvedValue(true),
      };

      const { app } = createApp({ todoRepository: failingRepo });
      const res = await request(app).get('/api/todos');

      expect(res.status).toBe(500);
      expect(res.body.error).toEqual({
        code: 'INTERNAL_SERVER_ERROR',
        message: 'An unexpected error occurred',
      });
      expect(JSON.stringify(res.body)).not.toContain('Sensitive internal DB string');
    });
  });
});
