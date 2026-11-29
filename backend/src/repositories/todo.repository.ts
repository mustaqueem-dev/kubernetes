import { CreateTodoInput, Todo, UpdateTodoInput } from '../types/todo';

/**
 * Abstraction for Todo persistence.
 * Designed so PostgreSQL or another backing store can replace the
 * in-memory implementation without changing services or HTTP routes.
 */
export interface TodoRepository {
  findAll(): Promise<Todo[]>;
  findById(id: string): Promise<Todo | null>;
  create(data: CreateTodoInput): Promise<Todo>;
  update(id: string, data: UpdateTodoInput): Promise<Todo | null>;
  delete(id: string): Promise<boolean>;
  ping(): Promise<boolean>;
}
