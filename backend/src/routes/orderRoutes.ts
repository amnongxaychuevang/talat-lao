import { Router } from 'express';
import { OrderController } from '../controllers/OrderController';
import { authMiddleware, roleMiddleware } from '../middleware/authMiddleware';

const router = Router();
const controller = new OrderController();

// All order routes require authentication
router.use(authMiddleware);

router.post('/', (req, res) => controller.create(req as any, res));
router.post('/pos', roleMiddleware(['admin', 'employee']), (req, res) => controller.createPOS(req as any, res));
router.get('/my', (req, res) => controller.getMyOrders(req as any, res));
router.get('/all', roleMiddleware(['admin', 'employee', 'pack_team']), (req, res) => controller.getAllOrders(req as any, res));
router.get('/:id', (req, res) => controller.getOrderById(req as any, res));
router.patch('/:id/status', roleMiddleware(['admin', 'employee', 'pack_team']), (req, res) => controller.updateOrderStatus(req as any, res));

export default router;
