import { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import { TodoService } from '../services/todo.service';

export const createTodoSchema = z.object({
  title: z
    .string({ required_error: 'Title is required' })
    .trim()
    .min(1, 'Title must not be empty')
    .max(120, 'Title must not exceed 120 characters'),
  description: z
    .string()
    .trim()
    .max(1000, 'Description must not exceed 1000 characters')
    .optional(),
});

export const updateTodoSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, 'Title must not be empty')
      .max(120, 'Title must not exceed 120 characters')
      .optional(),
    description: z
      .string()
      .trim()
      .max(1000, 'Description must not exceed 1000 characters')
      .optional(),
    completed: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field (title, description, completed) must be provided',
  });

export class TodoController {
  constructor(private readonly todoService: TodoService) {}

  list = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const todos = await this.todoService.listTodos();
      res.status(200).json(todos);
    } catch (err) {
      next(err);
    }
  };

  getById = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const todo = await this.todoService.getTodoById(req.params.id);
      res.status(200).json(todo);
    } catch (err) {
      next(err);
    }
  };

  create = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const todo = await this.todoService.createTodo(req.body);
      res.status(201).json(todo);
    } catch (err) {
      next(err);
    }
  };

  update = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const todo = await this.todoService.updateTodo(req.params.id, req.body);
      res.status(200).json(todo);
    } catch (err) {
      next(err);
    }
  };

  remove = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      await this.todoService.deleteTodo(req.params.id);
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  };
}
