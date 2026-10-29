import { Router } from 'express';
import { ExpenseController } from '../controllers/ExpenseController';
import { authMiddleware } from '../middleware/authMiddleware';

const router = Router();
const controller = new ExpenseController();

router.use(authMiddleware);

router.get('/', (req, res) => controller.getAll(req as any, res));
router.post('/', (req, res) => controller.create(req as any, res));
router.patch('/:id/approve', (req, res) => controller.approve(req as any, res));
router.patch('/:id/reject', (req, res) => controller.reject(req as any, res));

export default router;
