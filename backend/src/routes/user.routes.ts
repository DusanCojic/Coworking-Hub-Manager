import { Router } from 'express';
import { UserController } from '../controllers/user.controller';
import { authMiddleware, adminOnly } from '../middleware/auth.middleware';

const router = Router();
const userController = new UserController();

router.post('/register', (req, res) => userController.register(req, res));
router.post('/login', (req, res) => userController.login(req, res));

export default router;  