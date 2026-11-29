import { FormEvent, useState } from 'react';
import { CreateTodoPayload } from '../types/todo';

interface TodoFormProps {
  onCreate: (payload: CreateTodoPayload) => Promise<void>;
  disabled?: boolean;
}

export function TodoForm({ onCreate, disabled = false }: TodoFormProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmedTitle = title.trim();

    if (!trimmedTitle) {
      setValidationError('Title is required.');
      return;
    }

    if (trimmedTitle.length > 120) {
      setValidationError('Title must not exceed 120 characters.');
      return;
    }

    setValidationError(null);
    setSubmitting(true);

    try {
      const trimmedDesc = description.trim();
      await onCreate({
        title: trimmedTitle,
        ...(trimmedDesc ? { description: trimmedDesc } : {}),
      });
      setTitle('');
      setDescription('');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form className="todo-form" onSubmit={handleSubmit} aria-label="Create todo">
      <div className="form-group">
        <label htmlFor="todo-title">Title *</label>
        <input
          id="todo-title"
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="What needs to be done?"
          maxLength={120}
          disabled={disabled || submitting}
        />
      </div>

      <div className="form-group">
        <label htmlFor="todo-description">Description</label>
        <textarea
          id="todo-description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Optional details..."
          rows={2}
          maxLength={1000}
          disabled={disabled || submitting}
        />
      </div>

      {validationError && (
        <p className="form-error" role="alert">
          {validationError}
        </p>
      )}

      <button type="submit" className="btn btn-primary" disabled={disabled || submitting}>
        {submitting ? 'Adding...' : 'Add Todo'}
      </button>
    </form>
  );
}
