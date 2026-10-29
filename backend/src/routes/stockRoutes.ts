import { Router } from 'express';
import { StockController } from '../controllers/StockController';

const router = Router();
const controller = new StockController();
router.get('/test', (req, res) => controller.placeholder(req, res));

export default router;
