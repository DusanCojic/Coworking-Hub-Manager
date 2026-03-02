import { Router } from 'express';
import { StatsController } from '../controllers/stats.controller';
import { authMiddleware, adminOnly } from '../middleware/auth.middleware';

const router = Router();
const statsController = new StatsController();

router.get('/popularity', authMiddleware, adminOnly, (req, res) => statsController.getPopularity(req, res));
router.get('/revenue', authMiddleware, adminOnly, (req, res) => statsController.getRevenue(req, res));

export default router;
