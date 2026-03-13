import { Request, Response } from 'express';
import { ReservationService } from '../services/reservation.service';

const reservationService = new ReservationService();

export class ReservationController {

    async createReservation(req: any, res: Response) {
        try {
            const memberId = req.user.userId as string;
            const { spaceId, elementId, startTime, endTime } = req.body;

            const result = await reservationService.createReservation(
                memberId,
                spaceId,
                elementId,
                new Date(startTime),
                new Date(endTime)
            );

            res.status(201).json(result);
        }
        catch (error: any) {
            res.status(400).json({ message: error.message });
        }
    }

    async getCalendarEvents(req: Request, res: Response) {
        try {
            const spaceId = req.query.spaceId as string;
            const elementId = (req.query.elementId as string) || null;
            const type = (req.query.type as string) || undefined;
            const start = new Date(req.query.start as string);
            const end = new Date(req.query.end as string);

            const events = await reservationService.getCalendarEvents(spaceId, elementId, start, end, type);
            res.status(200).json(events);
        }
        catch (error: any) {
            res.status(500).json({ message: error.message });
        }
    }

    async getMemberReservations(req: any, res: Response) {
        try {
            const memberId = req.user.userId as string;
            const reservations = await reservationService.getMemberReservations(memberId);
            res.status(200).json(reservations);
        }
        catch (error: any) {
            res.status(500).json({ message: error.message });
        }
    }

    async cancelReservation(req: any, res: Response) {
        try {
            const memberId = req.user.userId as string;
            const reservationId = req.params.id as string;

            const result = await reservationService.cancelReservation(memberId, reservationId);
            res.status(200).json(result);
        }
        catch (error: any) {
            res.status(400).json({ message: error.message });
        }
    }

    async getManagedReservations(req: any, res: Response) {
        try {
            const managerId = req.user.userId as string;
            const reservations = await reservationService.getManagedReservations(managerId);
            res.status(200).json(reservations);
        }
        catch (error: any) {
            res.status(500).json({ message: error.message });
        }
    }

    async updateAttendance(req: any, res: Response) {
        try {
            const managerId = req.user.userId as string;
            const reservationId = req.params.id as string;
            const { status } = req.body as { status: 'confirmed' | 'no_show' };

            const result = await reservationService.updateAttendance(managerId, reservationId, status);
            res.status(200).json(result);
        }
        catch (error: any) {
            res.status(400).json({ message: error.message });
        }
    }

    async moveReservation(req: any, res: Response) {
        try {
            const managerId = req.user.userId as string;
            const reservationId = req.params.id as string;
            const { newStartTime, newEndTime, newElementId } = req.body as any;

            const result = await reservationService.moveReservation(
                managerId,
                reservationId,
                new Date(newStartTime),
                new Date(newEndTime),
                newElementId
            );
            res.status(200).json(result);
        }
        catch (error: any) {
            res.status(400).json({ message: error.message });
        }
    }
}
