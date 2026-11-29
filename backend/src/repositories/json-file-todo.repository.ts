import { randomUUID } from 'node:crypto';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { CreateTodoInput, Todo, UpdateTodoInput } from '../types/todo';
import { TodoRepository } from './todo.repository';

/**
 * File-backed TodoRepository that persists todos as a JSON array on disk.
 * Uses a serialized write queue and atomic temp-file rename to prevent
 * concurrent write corruption.
 */
export class JsonFileTodoRepository implements TodoRepository {
  private readonly filePath: string;
  private writeQueue: Promise<void> = Promise.resolve();

  constructor(filePath: string) {
    this.filePath = path.resolve(filePath);
  }

  private async ensureDirectory(): Promise<void> {
    await fs.mkdir(path.dirname(this.filePath), { recursive: true });
  }

  private async readTodos(): Promise<Todo[]> {
    try {
      const raw = await fs.readFile(this.filePath, 'utf-8');
      if (!raw.trim()) {
        return [];
      }
      const parsed: unknown = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as Todo[]) : [];
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === 'ENOENT') {
        return [];
      }
      throw err;
    }
  }

  private async writeTodos(todos: Todo[]): Promise<void> {
    await this.ensureDirectory();
    const tempPath = `${this.filePath}.tmp`;
    await fs.writeFile(tempPath, JSON.stringify(todos, null, 2), 'utf-8');
    await fs.rename(tempPath, this.filePath);
  }

  private enqueue<T>(operation: () => Promise<T>): Promise<T> {
    const result = this.writeQueue.then(operation);
    this.writeQueue = result.then(
      () => undefined,
      () => undefined
    );
    return result;
  }

  async findAll(): Promise<Todo[]> {
    await this.writeQueue;
    const todos = await this.readTodos();
    return todos.sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }

  async findById(id: string): Promise<Todo | null> {
    await this.writeQueue;
    const todos = await this.readTodos();
    return todos.find((t) => t.id === id) ?? null;
  }

  async create(data: CreateTodoInput): Promise<Todo> {
    return this.enqueue(async () => {
      const todos = await this.readTodos();
      const now = new Date().toISOString();
      const todo: Todo = {
        id: randomUUID(),
        title: data.title,
        ...(data.description !== undefined ? { description: data.description } : {}),
        completed: false,
        createdAt: now,
        updatedAt: now,
      };
      todos.push(todo);
      await this.writeTodos(todos);
      return todo;
    });
  }

  async update(id: string, data: UpdateTodoInput): Promise<Todo | null> {
    return this.enqueue(async () => {
      const todos = await this.readTodos();
      const index = todos.findIndex((t) => t.id === id);
      if (index === -1) {
        return null;
      }

      const existing = todos[index];
      const updated: Todo = {
        ...existing,
        ...(data.title !== undefined ? { title: data.title } : {}),
        ...(data.description !== undefined ? { description: data.description } : {}),
        ...(data.completed !== undefined ? { completed: data.completed } : {}),
        updatedAt: new Date().toISOString(),
      };

      todos[index] = updated;
      await this.writeTodos(todos);
      return updated;
    });
  }

  async delete(id: string): Promise<boolean> {
    return this.enqueue(async () => {
      const todos = await this.readTodos();
      const filtered = todos.filter((t) => t.id !== id);
      if (filtered.length === todos.length) {
        return false;
      }
      await this.writeTodos(filtered);
      return true;
    });
  }

  async ping(): Promise<boolean> {
    try {
      await this.ensureDirectory();
      return true;
    } catch {
      return false;
    }
  }
}
