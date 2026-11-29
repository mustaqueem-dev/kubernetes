import { randomUUID } from 'node:crypto';
import { Pool } from 'pg';
import { CreateTodoInput, Todo, UpdateTodoInput } from '../types/todo';
import { TodoRepository } from './todo.repository';

interface TodoRow {
  id: string;
  title: string;
  description: string | null;
  completed: boolean;
  created_at: Date | string;
  updated_at: Date | string;
}

function mapRowToTodo(row: TodoRow): Todo {
  return {
    id: row.id,
    title: row.title,
    ...(row.description !== null ? { description: row.description } : {}),
    completed: row.completed,
    createdAt:
      row.created_at instanceof Date
        ? row.created_at.toISOString()
        : new Date(row.created_at).toISOString(),
    updatedAt:
      row.updated_at instanceof Date
        ? row.updated_at.toISOString()
        : new Date(row.updated_at).toISOString(),
  };
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export class PostgresTodoRepository implements TodoRepository {
  constructor(private readonly pool: Pool) {}

  async findAll(): Promise<Todo[]> {
    const result = await this.pool.query<TodoRow>(
      `SELECT id, title, description, completed, created_at, updated_at
       FROM todos
       ORDER BY created_at DESC`
    );
    return result.rows.map(mapRowToTodo);
  }

  async findById(id: string): Promise<Todo | null> {
    if (!UUID_REGEX.test(id)) {
      return null;
    }
    const result = await this.pool.query<TodoRow>(
      `SELECT id, title, description, completed, created_at, updated_at
       FROM todos
       WHERE id = $1`,
      [id]
    );
    if (result.rows.length === 0) {
      return null;
    }
    return mapRowToTodo(result.rows[0]);
  }

  async create(data: CreateTodoInput): Promise<Todo> {
    const id = randomUUID();
    const result = await this.pool.query<TodoRow>(
      `INSERT INTO todos (id, title, description, completed)
       VALUES ($1, $2, $3, FALSE)
       RETURNING id, title, description, completed, created_at, updated_at`,
      [id, data.title, data.description ?? null]
    );
    return mapRowToTodo(result.rows[0]);
  }

  async update(id: string, data: UpdateTodoInput): Promise<Todo | null> {
    if (!UUID_REGEX.test(id)) {
      return null;
    }
    const setClauses: string[] = [];
    const values: unknown[] = [];
    let paramIndex = 1;

    if (data.title !== undefined) {
      setClauses.push(`title = $${paramIndex++}`);
      values.push(data.title);
    }
    if (data.description !== undefined) {
      setClauses.push(`description = $${paramIndex++}`);
      values.push(data.description || null);
    }
    if (data.completed !== undefined) {
      setClauses.push(`completed = $${paramIndex++}`);
      values.push(data.completed);
    }

    if (setClauses.length === 0) {
      return this.findById(id);
    }

    setClauses.push('updated_at = NOW()');
    values.push(id);

    const result = await this.pool.query<TodoRow>(
      `UPDATE todos
       SET ${setClauses.join(', ')}
       WHERE id = $${paramIndex}
       RETURNING id, title, description, completed, created_at, updated_at`,
      values
    );

    if (result.rows.length === 0) {
      return null;
    }
    return mapRowToTodo(result.rows[0]);
  }

  async delete(id: string): Promise<boolean> {
    if (!UUID_REGEX.test(id)) {
      return false;
    }
    const result = await this.pool.query('DELETE FROM todos WHERE id = $1', [id]);
    return (result.rowCount ?? 0) > 0;
  }

  async ping(): Promise<boolean> {
    try {
      await this.pool.query('SELECT 1');
      return true;
    } catch {
      return false;
    }
  }
}
