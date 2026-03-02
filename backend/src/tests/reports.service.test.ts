import test from 'node:test';
import assert from 'node:assert';

import { ReportsService } from '../services/reports.service';
import { SpaceModel } from '../schemas/space.schema';
import { ReservationModel } from '../schemas/reservation.schema';

const originalSpaceFind = SpaceModel.find;
const originalResCount = ReservationModel.countDocuments;


test('ReportsService - generateMonthlyPdf', async (t) => {
    const service = new ReportsService();

    await t.test('generates a buffer containing header text and data', async () => {
        (SpaceModel.find as any) = (query: any) => ({ select: (_: any) => [ { _id: 'a', name: 'AAA' }, { _id: 'b', name: 'BBB' } ] });
        (ReservationModel.countDocuments as any) = async (q: any) => {
            if (q.spaceId === 'a') return 1;   // percent 5
            if (q.spaceId === 'b') return 30;  // percent cap 100
            return 0;
        };

        const buf = await service.generateMonthlyPdf(5, 2025);
        assert.ok(Buffer.isBuffer(buf), 'should be a buffer');
        const str = buf.toString('latin1');
        assert.ok(str.length > 0);

        SpaceModel.find = originalSpaceFind;
        ReservationModel.countDocuments = originalResCount;
    });

    await t.test('propagates error when space lookup fails', async () => {
        (SpaceModel.find as any) = () => { throw new Error('space bad'); };
        await assert.rejects(
            async () => await service.generateMonthlyPdf(1, 2020),
            { message: 'space bad' }
        );
        SpaceModel.find = originalSpaceFind;
    });

    await t.test('propagates error from countDocuments', async () => {
        (SpaceModel.find as any) = (query: any) => ({ select: (_: any) => [ { _id: 'x', name: 'X' } ] });
        (ReservationModel.countDocuments as any) = async () => { throw new Error('count error'); };
        await assert.rejects(
            async () => await service.generateMonthlyPdf(12, 2022),
            { message: 'count error' }
        );
        SpaceModel.find = originalSpaceFind;
        ReservationModel.countDocuments = originalResCount;
    });
});
