import { Router } from 'express';
import {
  createTodoSchema,
  TodoController,
  updateTodoSchema,
} from '../controllers/todo.controller';
import { validateBody } from '../middleware/validate';

export function createTodoRouter(controller: TodoController): Router {
  const router = Router();

  router.get('/', controller.list);
  router.post('/', validateBody(createTodoSchema), controller.create);
  router.get('/:id', controller.getById);
  router.put('/:id', validateBody(updateTodoSchema), controller.update);
  router.patch('/:id', validateBody(updateTodoSchema), controller.update);
  router.delete('/:id', controller.remove);

  return router;
}
