import { randomUUID } from 'node:crypto';
import { CreateTodoInput, Todo, UpdateTodoInput } from '../types/todo';
import { TodoRepository } from './todo.repository';

export class InMemoryTodoRepository implements TodoRepository {
  private readonly store = new Map<string, Todo>();

  async findAll(): Promise<Todo[]> {
    return Array.from(this.store.values()).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }

  async findById(id: string): Promise<Todo | null> {
    return this.store.get(id) ?? null;
  }

  async create(data: CreateTodoInput): Promise<Todo> {
    const now = new Date().toISOString();
    const todo: Todo = {
      id: randomUUID(),
      title: data.title,
      ...(data.description !== undefined ? { description: data.description } : {}),
      completed: false,
      createdAt: now,
      updatedAt: now,
    };
    this.store.set(todo.id, todo);
    return todo;
  }

  async update(id: string, data: UpdateTodoInput): Promise<Todo | null> {
    const existing = this.store.get(id);
    if (!existing) {
      return null;
    }

    const updated: Todo = {
      ...existing,
      ...(data.title !== undefined ? { title: data.title } : {}),
      ...(data.description !== undefined ? { description: data.description } : {}),
      ...(data.completed !== undefined ? { completed: data.completed } : {}),
      updatedAt: new Date().toISOString(),
    };

    this.store.set(id, updated);
    return updated;
  }

  async delete(id: string): Promise<boolean> {
    return this.store.delete(id);
  }

  async ping(): Promise<boolean> {
    return true;
  }
}
