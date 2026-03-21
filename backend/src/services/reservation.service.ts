import { ReservationModel } from "../schemas/reservation.schema";
import { SpaceElementModel } from "../schemas/space-element.schema";
import { SpaceModel } from "../schemas/space.schema";
import mongoose from "mongoose";

export class ReservationService {;

    async createReservation(
        memberId: string,
        spaceId: string,
        elementId: string,
        startTime: Date,
        endTime: Date
    ) {
        if (!mongoose.Types.ObjectId.isValid(memberId) ||
            !mongoose.Types.ObjectId.isValid(spaceId) ||
            !mongoose.Types.ObjectId.isValid(elementId)) {
            throw new Error("Nevalidni ID-ovi za rezervaciju.");
        }

        if (startTime >= endTime)
            throw new Error("Početak rezervacije mora biti pre kraja.");

        if (startTime <= new Date())
            throw new Error("Rezervacija mora biti u budućnosti.");

        const sDate = new Date(startTime).setHours(0, 0, 0, 0);
        const eDate = new Date(endTime).setHours(0, 0, 0, 0);
        if (sDate !== eDate)
            throw new Error("Rezervacija mora biti unutar jednog dana.");

        const space = await SpaceModel.findById(spaceId);
        if (!space) throw new Error("Prostor ne postoji.");

        const element = await SpaceElementModel.findById(elementId);
        if (!element || element.spaceId.toString() !== spaceId)
            throw new Error("Element ne pripada izabranom prostoru.");

        const noShowCount = await ReservationModel.countDocuments({
            memberId,
            spaceId,
            status: 'no_show'
        });

        if (noShowCount >= (space as any).maxViolations)
            throw new Error("Korisnik više ne može da koristi taj prostor zbog previše nedolazaka.");

        let targetElementId = elementId;

        if (element.type === 'open_space') {
            const openSpaceElements = await SpaceElementModel.find({
                spaceId,
                type: 'open_space'
            });

            const overlapRangeQuery = {
                status: { $in: ['pending', 'confirmed', 'no_show'] },
                $or: [
                    { startTime: { $lt: endTime }, endTime: { $gt: startTime } }
                ]
            };

            let selectedElement: any = null;

            for (const openElement of openSpaceElements) {
                const overlapCount = await ReservationModel.countDocuments({
                    ...overlapRangeQuery,
                    elementId: openElement._id
                });

                if (overlapCount < openElement.capacity) {
                    selectedElement = openElement;
                    break;
                }
            }

            if (!selectedElement)
                throw new Error("Termin je popunjen.");

            targetElementId = selectedElement._id.toString();
        } else {
            const overlap = await ReservationModel.findOne({
                elementId,
                status: { $in: ['pending', 'confirmed', 'no_show'] },
                $or: [
                    { startTime: { $lt: endTime }, endTime: { $gt: startTime } }
                ]
            });

            if (overlap)
                throw new Error("Već postoji rezervacija u tom terminu.");
        }

        const memberElementOverlap = await ReservationModel.findOne({
            memberId,
            elementId: targetElementId,
            status: { $in: ['pending', 'confirmed', 'no_show'] },
            $or: [
                { startTime: { $lt: endTime }, endTime: { $gt: startTime } }
            ]
        });

        if (memberElementOverlap)
            throw new Error("Već imate rezervaciju za ovaj element u izabranom terminu.");

        const reservation = new ReservationModel({
            memberId,
            spaceId,
            elementId: targetElementId,
            startTime,
            endTime,
            status: 'pending'
        });

        await reservation.save();
        return { message: "Rezervacija je kreirana." };
    }

    async getCalendarEvents(spaceId: string, elementId: string | null, start: Date, end: Date, type?: string) {
        const query: any = {
            spaceId,
            status: { $ne: 'canceled' }
        };

        if (elementId) {
            query.elementId = elementId;
        } else if (type) {
            const elements = await SpaceElementModel.find({ spaceId, type });
            query.elementId = { $in: elements.map(e => e._id) };
        }

        const reservations = await ReservationModel.find(query).select('startTime endTime status elementId');

        return reservations.filter((reservation: any) => {
            const reservationStart = new Date(reservation.startTime);
            const reservationEnd = new Date(reservation.endTime);

            if (Number.isNaN(reservationStart.getTime()) || Number.isNaN(reservationEnd.getTime())) {
                return false;
            }

            return reservationStart < end && reservationEnd > start;
        });
    }

    async getMemberReservations(memberId: string) {
        return await ReservationModel.find({ memberId })
            .populate('spaceId', 'name city')
            .sort({ startTime: -1 })
            .exec();
    }

    async cancelReservation(memberId: string, reservationId: string) {
        const reservation = await ReservationModel.findById(reservationId);
        if (!reservation || reservation.memberId.toString() !== memberId)
            throw new Error("Rezervacija nije pronađena.");

        const now = new Date();
        const diff = reservation.startTime.getTime() - now.getTime();
        if (diff < 12 * 60 * 60 * 1000)
            throw new Error("Rezervacije na manje od 12 sati se ne mogu otkazati.");

        reservation.status = 'canceled';
        await reservation.save();
        return { message: "Rezervacija je otkazana." };
    }

    async getManagedReservations(managerId: string) {
        const spaces = await SpaceModel.find({ managerId });
        const ids = spaces.map(s => s._id);
        return await ReservationModel.find({
            spaceId: { $in: ids }
        }).sort({ startTime: 1 });
    }

    async updateAttendance(
        managerId: string,
        reservationId: string,
        status: 'confirmed' | 'no_show'
    ) {
        const reservation = await ReservationModel.findById(reservationId);
        if (!reservation) throw new Error("Rezervacija nije pronađena.");

        const space = await SpaceModel.findOne({
            _id: reservation.spaceId.toString(),
            managerId: managerId
        });

        if (!space) throw new Error("Niste ovlašćeni menadžer.");

        const now = new Date();
        const utcNow = new Date(now.getTime() - (now.getTimezoneOffset() * 60000));
        const limitTime = new Date(reservation.startTime.getTime() + 10 * 60 * 1000);

        if (utcNow < limitTime) {
            throw new Error("Opcija dostupna 10 minuta po započetom terminu.");
        }

        reservation.status = status;
        await reservation.save();

        if (status === 'no_show') {
            const noShowCount = await ReservationModel.countDocuments({
                memberId: reservation.memberId,
                spaceId: reservation.spaceId,
                status: 'no_show'
            });

            if (noShowCount >= space.maxViolations) {
                await SpaceModel.findByIdAndUpdate(reservation.spaceId, {
                    $addToSet: { bannedMembers: reservation.memberId }
                });
            }
        }

        return { message: "Prisustvo evidentirano." };
    }

    async moveReservation(
        managerId: string,
        reservationId: string,
        newStartTime: Date,
        newEndTime: Date,
        newElementId?: string
    ) {
        const reservation = await ReservationModel.findById(reservationId);
        if (!reservation)
            throw new Error("Rezervacija nije pronađena.");

        const space = await SpaceModel.findOne({
            _id: reservation.spaceId.toString(),
            managerId: managerId
        } as any);
        
        if (!space)
            throw new Error("Niste ovlašćeni menadžer.");

        let targetElementId = reservation.elementId.toString();
        if (newElementId) {
            const oldEl = await SpaceElementModel.findById(reservation.elementId);
            const newEl = await SpaceElementModel.findById(newElementId);
            if (oldEl?.type !== newEl?.type)
                throw new Error("Pomeranje dozvoljeno samo unutar istog tipa elementa.");
            
            targetElementId = newElementId;
        }

        const overlap = await ReservationModel.findOne({
            _id: { $ne: new mongoose.Types.ObjectId(reservationId) },
            elementId: targetElementId,
            status: { $ne: 'canceled' },
            $or: [
                { startTime: { $lt: newEndTime }, endTime: { $gt: newStartTime } }
            ]
        });
        if (overlap)
            throw new Error("Termin je zauzet.");

        reservation.startTime = newStartTime;
        reservation.endTime = newEndTime;
        reservation.elementId = new mongoose.Types.ObjectId(targetElementId);

        await reservation.save();
        return { message: "Termin pomeren." };
    }
}