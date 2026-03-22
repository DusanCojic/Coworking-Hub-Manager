import test from 'node:test';
import assert from 'node:assert';

import { ReportsService } from '../services/reports.service';
import { SpaceModel } from '../schemas/space.schema';
import { ReservationModel } from '../schemas/reservation.schema';
import { SpaceElementModel } from '../schemas/space-element.schema';

const originalSpaceFind = SpaceModel.find;
const originalResFind = ReservationModel.find;
const originalElementFind = SpaceElementModel.find;


test('ReportsService - generateMonthlyPdf', async (t) => {
    const service = new ReportsService();

    await t.test('generates a buffer containing header text and data', async () => {
        (SpaceModel.find as any) = (query: any) => ({ select: (_: any) => [ { _id: 'a', name: 'AAA' }, { _id: 'b', name: 'BBB' } ] });

        (SpaceElementModel.find as any) = (q: any) => ({
            select: (_: any) => {
                if (q.spaceId === 'a') {
                    return [
                        { _id: 'elA1', type: 'open_space', capacity: 10 }
                    ];
                }

                if (q.spaceId === 'b') {
                    return [
                        { _id: 'elB1', type: 'office', capacity: 4 }
                    ];
                }

                return [];
            }
        });

        (ReservationModel.find as any) = async (q: any) => {
            if (q.spaceId === 'a') {
                return [
                    {
                        elementId: 'elA1',
                        startTime: new Date('2025-05-10T10:00:00.000Z'),
                        endTime: new Date('2025-05-10T12:00:00.000Z')
                    }
                ];
            }

            if (q.spaceId === 'b') {
                return [
                    {
                        elementId: 'elB1',
                        startTime: new Date('2025-05-12T09:00:00.000Z'),
                        endTime: new Date('2025-05-12T11:00:00.000Z')
                    }
                ];
            }

            return [];
        };

        const buf = await service.generateMonthlyPdf(5, 2025);
        assert.ok(Buffer.isBuffer(buf), 'should be a buffer');
        const str = buf.toString('latin1');
        assert.ok(str.length > 0);

        SpaceModel.find = originalSpaceFind;
        ReservationModel.find = originalResFind;
        SpaceElementModel.find = originalElementFind;
    });

    await t.test('propagates error when space lookup fails', async () => {
        (SpaceModel.find as any) = () => { throw new Error('space bad'); };
        await assert.rejects(
            async () => await service.generateMonthlyPdf(1, 2020),
            { message: 'space bad' }
        );
        SpaceModel.find = originalSpaceFind;
    });

    await t.test('propagates error from reservations lookup', async () => {
        (SpaceModel.find as any) = (query: any) => ({ select: (_: any) => [ { _id: 'x', name: 'X' } ] });
        (SpaceElementModel.find as any) = () => ({ select: (_: any) => [ { _id: 'elX', type: 'office', capacity: 2 } ] });
        (ReservationModel.find as any) = async () => { throw new Error('find error'); };

        await assert.rejects(
            async () => await service.generateMonthlyPdf(12, 2022),
            { message: 'find error' }
        );

        SpaceModel.find = originalSpaceFind;
        ReservationModel.find = originalResFind;
        SpaceElementModel.find = originalElementFind;
    });
});
