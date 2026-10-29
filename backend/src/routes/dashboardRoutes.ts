import { Router } from 'express';
import { DashboardController } from '../controllers/DashboardController';
import { authMiddleware, roleMiddleware } from '../middleware/authMiddleware';

const router = Router();
const controller = new DashboardController();

router.get('/stats', authMiddleware, roleMiddleware(['admin', 'employee']), (req, res) => controller.getStats(req, res));

export default router;
