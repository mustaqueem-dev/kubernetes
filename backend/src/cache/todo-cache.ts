import Redis from 'ioredis';
import { env } from '../config/env';
import { Todo } from '../types/todo';
import { logger } from '../utils/logger';

const TODOS_LIST_CACHE_KEY = 'todos:all';

export interface TodoCache {
  getList(): Promise<Todo[] | null>;
  setList(todos: Todo[]): Promise<void>;
  invalidateList(): Promise<void>;
  close(): Promise<void>;
}

export class NoopTodoCache implements TodoCache {
  async getList(): Promise<Todo[] | null> {
    return null;
  }

  async setList(): Promise<void> {}

  async invalidateList(): Promise<void> {}

  async close(): Promise<void> {}
}

/**
 * Redis-backed cache for GET /api/todos.
 * Fails open on Redis errors so temporary cache unavailability never
 * interrupts PostgreSQL-backed Todo operations.
 */
export class RedisTodoCache implements TodoCache {
  private readonly client: Redis;
  private readonly ttlSeconds: number;

  constructor(
    options: {
      host?: string;
      port?: number;
      password?: string;
      ttlSeconds?: number;
    } = {}
  ) {
    this.ttlSeconds = options.ttlSeconds ?? env.REDIS_CACHE_TTL_SECONDS;
    this.client = new Redis({
      host: options.host ?? env.REDIS_HOST,
      port: options.port ?? env.REDIS_PORT,
      password: (options.password ?? env.REDIS_PASSWORD) || undefined,
      lazyConnect: true,
      enableOfflineQueue: false,
      connectTimeout: 2000,
      maxRetriesPerRequest: 1,
      retryStrategy: (times) => Math.min(times * 500, 5000),
    });

    this.client.on('error', (err) => {
      logger.warn('Redis client error (falling back to database)', { error: err.message });
    });
  }

  async connect(): Promise<void> {
    try {
      await this.client.connect();
      logger.info('Connected to Redis cache', {
        host: env.REDIS_HOST,
        port: env.REDIS_PORT,
        ttlSeconds: this.ttlSeconds,
      });
    } catch (err) {
      logger.warn('Initial Redis connection failed; continuing without cache', {
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  async getList(): Promise<Todo[] | null> {
    try {
      const raw = await this.client.get(TODOS_LIST_CACHE_KEY);
      if (!raw) {
        return null;
      }
      const parsed: unknown = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as Todo[]) : null;
    } catch (err) {
      logger.warn('Redis cache read failed; falling back to PostgreSQL', {
        error: err instanceof Error ? err.message : String(err),
      });
      return null;
    }
  }

  async setList(todos: Todo[]): Promise<void> {
    try {
      await this.client.set(
        TODOS_LIST_CACHE_KEY,
        JSON.stringify(todos),
        'EX',
        this.ttlSeconds
      );
    } catch (err) {
      logger.warn('Redis cache write failed', {
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  async invalidateList(): Promise<void> {
    try {
      await this.client.del(TODOS_LIST_CACHE_KEY);
    } catch (err) {
      logger.warn('Redis cache invalidation failed', {
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  async close(): Promise<void> {
    try {
      await this.client.quit();
    } catch {
      this.client.disconnect();
    }
  }
}
