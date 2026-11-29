import cors from 'cors';
import express, { Express } from 'express';
import { env } from './config/env';
import { HealthController } from './controllers/health.controller';
import { TodoController } from './controllers/todo.controller';
import { errorHandler } from './middleware/error-handler';
import { notFoundHandler } from './middleware/not-found';
import { requestLogger } from './middleware/request-logger';
import { JsonFileTodoRepository } from './repositories/json-file-todo.repository';
import { TodoRepository } from './repositories/todo.repository';
import { createHealthRouter } from './routes/health.routes';
import { createTodoRouter } from './routes/todo.routes';
import { HealthService } from './services/health.service';
import { TodoService } from './services/todo.service';

export interface AppDependencies {
  todoRepository?: TodoRepository;
  healthService?: HealthService;
  markStarted?: boolean;
}

export interface AppContext {
  app: Express;
  healthService: HealthService;
  todoRepository: TodoRepository;
}

export function createApp(deps: AppDependencies = {}): AppContext {
  const app = express();
  const todoRepository =
    deps.todoRepository ?? new JsonFileTodoRepository(env.DATA_FILE_PATH);
  const healthService = deps.healthService ?? new HealthService();

  // Register repository readiness check so future database health integrates seamlessly
  healthService.registerCheck('repository', () => todoRepository.ping());

  if (deps.markStarted !== false) {
    healthService.markStarted();
  }

  const todoService = new TodoService(todoRepository);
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

  return { app, healthService, todoRepository };
}
