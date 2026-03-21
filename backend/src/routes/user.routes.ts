import { Router } from 'express';
import { UserController } from '../controllers/user.controller';
import { authMiddleware, adminOnly } from '../middleware/auth.middleware';
import { profileUpload, validateProfileImageDimensions } from '../middleware/upload.middleware';

const router = Router();
const userController = new UserController();

router.post('/register', profileUpload.single('profilePicture'), (req, res) => userController.register(req, res));
router.post('/login', (req, res) => userController.login(req, res));
router.post('/admin-login', (req, res) => userController.adminLogin(req, res));
router.post('/forgot-password', (req, res) => userController.forgotPassword(req, res));
router.post('/reset-password', (req, res) => userController.resetPassword(req, res));
router.get('/profile', authMiddleware, (req, res) => userController.getProfile(req, res));
router.put('/update', authMiddleware, profileUpload.single('profilePicture'), validateProfileImageDimensions, (req, res) => userController.update(req, res));

export default router;  