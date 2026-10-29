import { Router } from 'express';
import { CustomerController } from '../controllers/CustomerController';
import { authMiddleware } from '../middleware/authMiddleware';

const router = Router();
const controller = new CustomerController();

router.use(authMiddleware);

router.get('/', (req, res) => controller.getAll(req as any, res));
router.put('/:id', (req, res) => controller.update(req as any, res));
router.delete('/:id', (req, res) => controller.delete(req as any, res));

export default router;
