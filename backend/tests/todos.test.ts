import { Pool } from 'pg';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app';
import { TodoCache } from '../src/cache/todo-cache';
import { InMemoryTodoRepository } from '../src/repositories/in-memory-todo.repository';
import { PostgresTodoRepository } from '../src/repositories/postgres-todo.repository';
import { TodoRepository } from '../src/repositories/todo.repository';
import { Todo } from '../src/types/todo';

function createTestApp(cache?: TodoCache) {
  return createApp({
    todoRepository: new InMemoryTodoRepository(),
    todoCache: cache,
  });
}

describe('Todo API (/api/todos)', () => {
  it('returns an empty list initially', async () => {
    const { app } = createTestApp();
    const res = await request(app).get('/api/todos');

    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });

  it('creates, retrieves, updates (PATCH and PUT), and deletes a todo', async () => {
    const { app } = createTestApp();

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

    const todoId = createRes.body.id as string;

    // List
    const listRes = await request(app).get('/api/todos');
    expect(listRes.status).toBe(200);
    expect(listRes.body).toHaveLength(1);

    // Get by ID
    const getRes = await request(app).get(`/api/todos/${todoId}`);
    expect(getRes.status).toBe(200);
    expect(getRes.body.id).toBe(todoId);

    // PATCH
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

    // PUT
    const putRes = await request(app).put(`/api/todos/${todoId}`).send({
      title: 'Deploy to Kubernetes v3',
      completed: false,
    });
    expect(putRes.status).toBe(200);
    expect(putRes.body).toMatchObject({
      id: todoId,
      title: 'Deploy to Kubernetes v3',
      completed: false,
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
      const { app } = createTestApp();

      const emptyTitle = await request(app).post('/api/todos').send({ title: '   ' });
      expect(emptyTitle.status).toBe(400);
      expect(emptyTitle.body.error.code).toBe('VALIDATION_ERROR');

      const missingTitle = await request(app).post('/api/todos').send({});
      expect(missingTitle.status).toBe(400);
      expect(missingTitle.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('returns 400 when title exceeds maximum length', async () => {
      const { app } = createTestApp();
      const res = await request(app)
        .post('/api/todos')
        .send({ title: 'a'.repeat(121) });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('returns 400 when PATCH body is empty', async () => {
      const { app } = createTestApp();
      const created = await request(app).post('/api/todos').send({ title: 'Valid' });

      const res = await request(app).patch(`/api/todos/${created.body.id}`).send({});
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('returns 400 on malformed JSON body', async () => {
      const { app } = createTestApp();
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
      const { app } = createTestApp();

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
      const { app } = createTestApp();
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

describe('Redis caching behavior', () => {
  it('serves cached list on cache hit and invalidates on write operations', async () => {
    let cachedTodos: Todo[] | null = null;
    const mockCache: TodoCache = {
      getList: vi.fn(async () => cachedTodos),
      setList: vi.fn(async (todos) => {
        cachedTodos = todos;
      }),
      invalidateList: vi.fn(async () => {
        cachedTodos = null;
      }),
      close: vi.fn(async () => {}),
    };

    const repo = new InMemoryTodoRepository();
    const findAllSpy = vi.spyOn(repo, 'findAll');
    const { app } = createApp({ todoRepository: repo, todoCache: mockCache });

    // First GET -> cache miss -> queries repository and populates cache
    await request(app).get('/api/todos');
    expect(findAllSpy).toHaveBeenCalledTimes(1);
    expect(mockCache.setList).toHaveBeenCalledTimes(1);

    // Second GET -> cache hit -> does not query repository
    await request(app).get('/api/todos');
    expect(findAllSpy).toHaveBeenCalledTimes(1);

    // Create -> invalidates cache
    const created = await request(app).post('/api/todos').send({ title: 'Cached task' });
    expect(mockCache.invalidateList).toHaveBeenCalledTimes(1);

    // Next GET -> cache miss again -> queries repository
    const afterCreate = await request(app).get('/api/todos');
    expect(findAllSpy).toHaveBeenCalledTimes(2);
    expect(afterCreate.body).toHaveLength(1);

    // Update -> invalidates cache
    await request(app).patch(`/api/todos/${created.body.id}`).send({ completed: true });
    expect(mockCache.invalidateList).toHaveBeenCalledTimes(2);

    // Delete -> invalidates cache
    await request(app).delete(`/api/todos/${created.body.id}`);
    expect(mockCache.invalidateList).toHaveBeenCalledTimes(3);
  });
});

describe('PostgresTodoRepository query safety', () => {
  it('uses parameterized queries and returns null for non-UUID ids', async () => {
    const queryMock = vi.fn().mockResolvedValue({ rows: [], rowCount: 0 });
    const fakePool = { query: queryMock } as unknown as Pool;
    const repo = new PostgresTodoRepository(fakePool);

    const notFound = await repo.findById('not-a-uuid');
    expect(notFound).toBeNull();
    expect(queryMock).not.toHaveBeenCalled();

    const validUuid = '11111111-1111-4111-8111-111111111111';
    await repo.findById(validUuid);
    expect(queryMock).toHaveBeenCalledWith(expect.stringContaining('WHERE id = $1'), [validUuid]);
  });
});
