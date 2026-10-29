import { Router } from 'express';
import { AuthController } from '../controllers/AuthController';
import { authMiddleware } from '../middleware/authMiddleware';

const router = Router();
const controller = new AuthController();

router.post('/register', (req, res) => controller.register(req, res));
router.post('/login', (req, res) => controller.login(req, res));
router.get('/me', authMiddleware, (req: any, res) => controller.me(req, res));
router.put('/me', authMiddleware, (req: any, res) => controller.updateProfile(req, res));

export default router;
