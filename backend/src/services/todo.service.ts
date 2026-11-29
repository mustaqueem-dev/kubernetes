import { NoopTodoCache, TodoCache } from '../cache/todo-cache';
import { TodoRepository } from '../repositories/todo.repository';
import { CreateTodoInput, Todo, UpdateTodoInput } from '../types/todo';
import { NotFoundError } from '../utils/app-error';

export class TodoService {
  constructor(
    private readonly repository: TodoRepository,
    private readonly cache: TodoCache = new NoopTodoCache()
  ) {}

  async listTodos(): Promise<Todo[]> {
    const cached = await this.cache.getList();
    if (cached !== null) {
      return cached;
    }

    const todos = await this.repository.findAll();
    await this.cache.setList(todos);
    return todos;
  }

  async getTodoById(id: string): Promise<Todo> {
    const todo = await this.repository.findById(id);
    if (!todo) {
      throw new NotFoundError(`Todo with id '${id}' not found`);
    }
    return todo;
  }

  async createTodo(input: CreateTodoInput): Promise<Todo> {
    const created = await this.repository.create(input);
    await this.cache.invalidateList();
    return created;
  }

  async updateTodo(id: string, input: UpdateTodoInput): Promise<Todo> {
    const updated = await this.repository.update(id, input);
    if (!updated) {
      throw new NotFoundError(`Todo with id '${id}' not found`);
    }
    await this.cache.invalidateList();
    return updated;
  }

  async deleteTodo(id: string): Promise<void> {
    const deleted = await this.repository.delete(id);
    if (!deleted) {
      throw new NotFoundError(`Todo with id '${id}' not found`);
    }
    await this.cache.invalidateList();
  }
}
