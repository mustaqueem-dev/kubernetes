import { useCallback, useEffect, useState } from 'react';
import { todoApi } from './api/todoApi';
import { TodoForm } from './components/TodoForm';
import { TodoItem } from './components/TodoItem';
import { CreateTodoPayload, Todo, UpdateTodoPayload } from './types/todo';

export function App() {
  const [todos, setTodos] = useState<Todo[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadTodos = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await todoApi.list();
      setTodos(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load todos.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadTodos();
  }, [loadTodos]);

  const handleCreate = async (payload: CreateTodoPayload) => {
    setError(null);
    try {
      const created = await todoApi.create(payload);
      setTodos((prev) => [created, ...prev]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create todo.');
      throw err;
    }
  };

  const handleUpdate = async (id: string, payload: UpdateTodoPayload) => {
    setError(null);
    try {
      const updated = await todoApi.update(id, payload);
      setTodos((prev) => prev.map((item) => (item.id === id ? updated : item)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update todo.');
      throw err;
    }
  };

  const handleDelete = async (id: string) => {
    setError(null);
    try {
      await todoApi.remove(id);
      setTodos((prev) => prev.filter((item) => item.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete todo.');
      throw err;
    }
  };

  const completedCount = todos.filter((t) => t.completed).length;

  return (
    <div className="app-container">
      <header className="app-header">
        <h1>Kubernetes Todo Platform</h1>
        <p className="subtitle">
          {todos.length} {todos.length === 1 ? 'task' : 'tasks'} ({completedCount} completed)
        </p>
      </header>

      <main>
        <TodoForm onCreate={handleCreate} disabled={loading && todos.length === 0} />

        {error && (
          <div className="error-banner" role="alert">
            <span>{error}</span>
            <button type="button" className="btn btn-secondary" onClick={loadTodos}>
              Retry
            </button>
          </div>
        )}

        {loading ? (
          <div className="status-state" role="status" aria-live="polite">
            Loading todos...
          </div>
        ) : todos.length === 0 ? (
          <div className="status-state empty-state">
            No todos yet. Create your first task above.
          </div>
        ) : (
          <ul className="todo-list">
            {todos.map((todo) => (
              <TodoItem
                key={todo.id}
                todo={todo}
                onUpdate={handleUpdate}
                onDelete={handleDelete}
              />
            ))}
          </ul>
        )}
      </main>
    </div>
  );
}

export default App;
