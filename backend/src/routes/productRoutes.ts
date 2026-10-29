import { Router } from 'express';
import { ProductController } from '../controllers/ProductController';
import { authMiddleware } from '../middleware/authMiddleware';

const router = Router();
const controller = new ProductController();

// All product routes require authentication
router.use(authMiddleware);

router.get('/', (req, res) => controller.getAll(req as any, res));
router.post('/', (req, res) => controller.create(req as any, res));
router.put('/:id', (req, res) => controller.update(req as any, res));
router.delete('/:id', (req, res) => controller.delete(req as any, res));

export default router;
