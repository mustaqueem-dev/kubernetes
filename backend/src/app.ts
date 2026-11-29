import cors from 'cors';
import express, { Express } from 'express';
import { NoopTodoCache, TodoCache } from './cache/todo-cache';
import { env } from './config/env';
import { HealthController } from './controllers/health.controller';
import { TodoController } from './controllers/todo.controller';
import { errorHandler } from './middleware/error-handler';
import { notFoundHandler } from './middleware/not-found';
import { requestLogger } from './middleware/request-logger';
import { InMemoryTodoRepository } from './repositories/in-memory-todo.repository';
import { TodoRepository } from './repositories/todo.repository';
import { createHealthRouter } from './routes/health.routes';
import { createTodoRouter } from './routes/todo.routes';
import { HealthService } from './services/health.service';
import { TodoService } from './services/todo.service';

export interface AppDependencies {
  todoRepository?: TodoRepository;
  todoCache?: TodoCache;
  healthService?: HealthService;
  markStarted?: boolean;
}

export interface AppContext {
  app: Express;
  healthService: HealthService;
  todoRepository: TodoRepository;
  todoCache: TodoCache;
}

export function createApp(deps: AppDependencies = {}): AppContext {
  const app = express();
  const todoRepository = deps.todoRepository ?? new InMemoryTodoRepository();
  const todoCache = deps.todoCache ?? new NoopTodoCache();
  const healthService = deps.healthService ?? new HealthService();

  // Readiness depends on PostgreSQL (or configured repository), while liveness stays independent
  healthService.registerCheck('postgres', () => todoRepository.ping());

  if (deps.markStarted !== false) {
    healthService.markStarted();
  }

  const todoService = new TodoService(todoRepository, todoCache);
  const todoController = new TodoController(todoService);
  const healthController = new HealthController(healthService);

  app.disable('x-powered-by');
  app.use(
    cors({
      origin: env.CORS_ORIGIN === '*' ? true : env.CORS_ORIGIN.split(',').map((o) => o.trim()),
    })
  );
  app.use(express.json({ limit: '64kb' }));
  app.use(requestLogger);

  app.use('/', createHealthRouter(healthController));
  app.use('/api/todos', createTodoRouter(todoController));

  app.use(notFoundHandler);
  app.use(errorHandler);

  return { app, healthService, todoRepository, todoCache };
}
