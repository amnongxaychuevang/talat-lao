import { Router } from 'express';
import { LogController } from '../controllers/LogController';
import { authMiddleware, roleMiddleware } from '../middleware/authMiddleware';

const router = Router();
const controller = new LogController();

router.use(authMiddleware, roleMiddleware(['admin', 'employee', 'pack_team']));

router.get('/activity', (req, res) => controller.getActivityLogs(req, res));
router.get('/expenses', (req, res) => controller.getExpenseLogs(req, res));

export default router;
