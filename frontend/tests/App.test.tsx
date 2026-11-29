import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../src/App';
import { todoApi } from '../src/api/todoApi';
import { Todo } from '../src/types/todo';

vi.mock('../src/api/todoApi', () => ({
  todoApi: {
    list: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
  },
}));

const mockedApi = vi.mocked(todoApi);

const sampleTodo: Todo = {
  id: '1',
  title: 'Configure readiness probe',
  description: 'Expose /readyz endpoint',
  completed: false,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

describe('App', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('shows loading state then empty state when no todos exist', async () => {
    mockedApi.list.mockResolvedValueOnce([]);

    render(<App />);

    expect(screen.getByText(/loading todos/i)).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText(/no todos yet/i)).toBeInTheDocument();
    });
  });

  it('creates, toggles, edits, and deletes a todo', async () => {
    const user = userEvent.setup();
    mockedApi.list.mockResolvedValueOnce([]);
    mockedApi.create.mockResolvedValueOnce(sampleTodo);
    mockedApi.update.mockResolvedValueOnce({ ...sampleTodo, completed: true });
    mockedApi.update.mockResolvedValueOnce({
      ...sampleTodo,
      title: 'Updated probe task',
      completed: true,
    });
    mockedApi.remove.mockResolvedValueOnce(undefined);

    render(<App />);
    await waitFor(() => expect(screen.getByText(/no todos yet/i)).toBeInTheDocument());

    // Create
    await user.type(screen.getByLabelText(/title \*/i), 'Configure readiness probe');
    await user.type(screen.getByLabelText(/description/i), 'Expose /readyz endpoint');
    await user.click(screen.getByRole('button', { name: /add todo/i }));

    expect(await screen.findByText('Configure readiness probe')).toBeInTheDocument();

    // Toggle complete
    const checkbox = screen.getByRole('checkbox');
    await user.click(checkbox);
    await waitFor(() => expect(mockedApi.update).toHaveBeenCalledWith('1', { completed: true }));

    // Edit
    await user.click(screen.getByRole('button', { name: /edit/i }));
    const editTitleInput = screen.getByLabelText(/edit title/i);
    await user.clear(editTitleInput);
    await user.type(editTitleInput, 'Updated probe task');
    await user.click(screen.getByRole('button', { name: /save/i }));

    expect(await screen.findByText('Updated probe task')).toBeInTheDocument();

    // Delete
    await user.click(screen.getByRole('button', { name: /delete/i }));
    await waitFor(() => {
      expect(screen.queryByText('Updated probe task')).not.toBeInTheDocument();
    });
  });

  it('displays an error banner and allows retry when API request fails', async () => {
    const user = userEvent.setup();
    mockedApi.list.mockRejectedValueOnce(new Error('Server unavailable'));
    mockedApi.list.mockResolvedValueOnce([sampleTodo]);

    render(<App />);

    expect(await screen.findByRole('alert')).toHaveTextContent('Server unavailable');

    await user.click(screen.getByRole('button', { name: /retry/i }));

    expect(await screen.findByText('Configure readiness probe')).toBeInTheDocument();
  });
});
