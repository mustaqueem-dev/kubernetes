import { TodoRepository } from '../repositories/todo.repository';
import { CreateTodoInput, Todo, UpdateTodoInput } from '../types/todo';
import { NotFoundError } from '../utils/app-error';

export class TodoService {
  constructor(private readonly repository: TodoRepository) {}

  async listTodos(): Promise<Todo[]> {
    return this.repository.findAll();
  }

  async getTodoById(id: string): Promise<Todo> {
    const todo = await this.repository.findById(id);
    if (!todo) {
      throw new NotFoundError(`Todo with id '${id}' not found`);
    }
    return todo;
  }

  async createTodo(input: CreateTodoInput): Promise<Todo> {
    return this.repository.create(input);
  }

  async updateTodo(id: string, input: UpdateTodoInput): Promise<Todo> {
    const updated = await this.repository.update(id, input);
    if (!updated) {
      throw new NotFoundError(`Todo with id '${id}' not found`);
    }
    return updated;
  }

  async deleteTodo(id: string): Promise<void> {
    const deleted = await this.repository.delete(id);
    if (!deleted) {
      throw new NotFoundError(`Todo with id '${id}' not found`);
    }
  }
}
