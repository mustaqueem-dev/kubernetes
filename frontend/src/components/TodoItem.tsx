import { FormEvent, useState } from 'react';
import { Todo, UpdateTodoPayload } from '../types/todo';

interface TodoItemProps {
  todo: Todo;
  onUpdate: (id: string, payload: UpdateTodoPayload) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

export function TodoItem({ todo, onUpdate, onDelete }: TodoItemProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [editTitle, setEditTitle] = useState(todo.title);
  const [editDescription, setEditDescription] = useState(todo.description ?? '');
  const [editError, setEditError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleToggle = async () => {
    setBusy(true);
    try {
      await onUpdate(todo.id, { completed: !todo.completed });
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    setBusy(true);
    try {
      await onDelete(todo.id);
    } finally {
      setBusy(false);
    }
  };

  const handleSaveEdit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmed = editTitle.trim();
    if (!trimmed) {
      setEditError('Title must not be empty.');
      return;
    }

    setEditError(null);
    setBusy(true);
    try {
      await onUpdate(todo.id, {
        title: trimmed,
        description: editDescription.trim(),
      });
      setIsEditing(false);
    } finally {
      setBusy(false);
    }
  };

  const handleCancelEdit = () => {
    setEditTitle(todo.title);
    setEditDescription(todo.description ?? '');
    setEditError(null);
    setIsEditing(false);
  };

  if (isEditing) {
    return (
      <li className="todo-item todo-item-editing">
        <form onSubmit={handleSaveEdit} className="edit-form">
          <input
            type="text"
            aria-label="Edit title"
            value={editTitle}
            onChange={(e) => setEditTitle(e.target.value)}
            maxLength={120}
            disabled={busy}
          />
          <textarea
            aria-label="Edit description"
            value={editDescription}
            onChange={(e) => setEditDescription(e.target.value)}
            rows={2}
            maxLength={1000}
            disabled={busy}
          />
          {editError && (
            <p className="form-error" role="alert">
              {editError}
            </p>
          )}
          <div className="todo-actions">
            <button type="submit" className="btn btn-primary" disabled={busy}>
              Save
            </button>
            <button type="button" className="btn btn-secondary" onClick={handleCancelEdit} disabled={busy}>
              Cancel
            </button>
          </div>
        </form>
      </li>
    );
  }

  return (
    <li className={`todo-item ${todo.completed ? 'todo-completed' : ''}`}>
      <div className="todo-content">
        <label className="todo-checkbox-label">
          <input
            type="checkbox"
            checked={todo.completed}
            onChange={handleToggle}
            disabled={busy}
            aria-label={`Mark "${todo.title}" as ${todo.completed ? 'incomplete' : 'complete'}`}
          />
          <span className="todo-title">{todo.title}</span>
        </label>
        {todo.description && <p className="todo-description">{todo.description}</p>}
      </div>

      <div className="todo-actions">
        <button
          type="button"
          className="btn btn-secondary"
          onClick={() => setIsEditing(true)}
          disabled={busy}
        >
          Edit
        </button>
        <button
          type="button"
          className="btn btn-danger"
          onClick={handleDelete}
          disabled={busy}
        >
          Delete
        </button>
      </div>
    </li>
  );
}
