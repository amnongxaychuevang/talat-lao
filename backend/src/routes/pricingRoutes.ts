import { Router } from 'express';
import { PricingController } from '../controllers/PricingController';

const router = Router();
const controller = new PricingController();
router.get('/test', (req, res) => controller.placeholder(req, res));

export default router;
