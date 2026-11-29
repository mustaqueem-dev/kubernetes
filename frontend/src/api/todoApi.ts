import { getApiBaseUrl } from '../config/api';
import {
  ApiErrorBody,
  CreateTodoPayload,
  Todo,
  UpdateTodoPayload,
} from '../types/todo';

export class ApiClientError extends Error {
  public readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
  }
}

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const url = `${getApiBaseUrl()}${path}`;

  let response: Response;
  try {
    response = await fetch(url, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...options?.headers,
      },
    });
  } catch {
    throw new ApiClientError('Unable to reach the server. Please check your connection.', 0);
  }

  if (!response.ok) {
    let message = `Request failed with status ${response.status}`;
    try {
      const body = (await response.json()) as ApiErrorBody;
      if (body.error?.message) {
        message = body.error.message;
      }
    } catch {
      // Ignore non-JSON error responses
    }
    throw new ApiClientError(message, response.status);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const contentType = response.headers.get('content-type') ?? '';
  if (!contentType.includes('application/json')) {
    throw new ApiClientError(
      'Received an unexpected non-JSON response from the server. Ensure the backend API URL/proxy is configured.',
      response.status
    );
  }

  return (await response.json()) as T;
}

export const todoApi = {
  list: (): Promise<Todo[]> => request<Todo[]>('/api/todos'),
  create: (payload: CreateTodoPayload): Promise<Todo> =>
    request<Todo>('/api/todos', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  update: (id: string, payload: UpdateTodoPayload): Promise<Todo> =>
    request<Todo>(`/api/todos/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  remove: (id: string): Promise<void> =>
    request<void>(`/api/todos/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),
};
