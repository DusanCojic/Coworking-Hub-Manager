import { Router } from 'express';
import { ReportsController } from '../controllers/reports.controller';
import { authMiddleware, managerOnly } from '../middleware/auth.middleware';

const router = Router();
const reportsController = new ReportsController();

router.get(
    '/monthly-pdf',
    authMiddleware,
    managerOnly,
    (req, res) => reportsController.monthlyPdf(req, res)
);

export default router;
