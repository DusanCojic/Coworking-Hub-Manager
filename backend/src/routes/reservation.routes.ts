import { Router } from 'express';
import { ReservationController } from '../controllers/reservation.controller';
import { authMiddleware, managerOnly } from '../middleware/auth.middleware';

const router = Router();
const reservationController = new ReservationController();

// member endpoints
router.post(
    '/',
    authMiddleware,
    (req, res) => reservationController.createReservation(req, res)
);

router.get(
    '/member',
    authMiddleware,
    (req, res) => reservationController.getMemberReservations(req, res)
);

router.put(
    '/cancel/:id',
    authMiddleware,
    (req, res) => reservationController.cancelReservation(req, res)
);

router.get(
    '/events',
    (req, res) => reservationController.getCalendarEvents(req, res)
);

// manager endpoints
router.get(
    '/managed',
    authMiddleware,
    managerOnly,
    (req, res) => reservationController.getManagedReservations(req, res)
);

router.put(
    '/attendance/:id',
    authMiddleware,
    managerOnly,
    (req, res) => reservationController.updateAttendance(req, res)
);

router.put(
    '/move/:id',
    authMiddleware,
    managerOnly,
    (req, res) => reservationController.moveReservation(req, res)
);

export default router;