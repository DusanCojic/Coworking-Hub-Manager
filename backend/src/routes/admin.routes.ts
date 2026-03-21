import { Router } from 'express';
import { AdminController } from '../controllers/admin.controller';
import { authMiddleware, adminOnly } from '../middleware/auth.middleware';
import { profileUpload, validateProfileImageDimensions } from '../middleware/upload.middleware';

const router = Router();
const adminController = new AdminController();

// 1.1 Registrations/users
router.get('/registrations', authMiddleware, adminOnly, (req, res) => adminController.getRegistrations(req, res));
router.put('/registrations/:id/approve', authMiddleware, adminOnly, (req, res) => adminController.approveRegistration(req, res));
router.put('/registrations/:id/reject', authMiddleware, adminOnly, (req, res) => adminController.rejectRegistration(req, res));

router.get('/users', authMiddleware, adminOnly, (req, res) => adminController.getUsers(req, res));
router.put('/users/:id', authMiddleware, adminOnly, profileUpload.single('profilePicture'), validateProfileImageDimensions, (req, res) => adminController.updateUser(req, res));
router.delete('/users/:id', authMiddleware, adminOnly, (req, res) => adminController.deleteUser(req, res));

// 1.2 Space management
router.get('/spaces/pending', authMiddleware, adminOnly, (req, res) => adminController.getPendingSpaces(req, res));
router.put('/spaces/:id/approve', authMiddleware, adminOnly, (req, res) => adminController.approveSpace(req, res));

export default router;
