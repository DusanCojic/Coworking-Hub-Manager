import test from 'node:test';
import assert from 'node:assert';

import { StatsService } from '../services/stats.service';
import { SpaceModel } from '../schemas/space.schema';
import { ReservationModel } from '../schemas/reservation.schema';

const originalSpaceFind = SpaceModel.find;
const originalResCount = ReservationModel.countDocuments;
const originalResFind = ReservationModel.find;


test('StatsService - getPopularity', async (t) => {
    const service = new StatsService();

    await t.test('returns popularity data for each space', async () => {
        (SpaceModel.find as any) = (query: any) => ({
            select: (_: any) => [
                { _id: 's1', name: 'Space1', likes: 4, dislikes: 2 },
                { _id: 's2', name: 'Space2' }
            ]
        });

        let callArgs: any[] = [];
        (ReservationModel.countDocuments as any) = async (q: any) => {
            callArgs.push(q);
            if (q.spaceId === 's1') return 3;
            if (q.spaceId === 's2') return 0;
            return 0;
        };

        const res = await service.getPopularity();
        assert.strictEqual(res.length, 2);
        assert.deepStrictEqual(res[0], {
            spaceId: 's1',
            name: 'Space1',
            reservations: 3,
            likes: 4,
            dislikes: 2
        });
        assert.deepStrictEqual(res[1], {
            spaceId: 's2',
            name: 'Space2',
            reservations: 0,
            likes: 0,
            dislikes: 0
        });
        
        assert.strictEqual(callArgs.length, 2);

        SpaceModel.find = originalSpaceFind;
        ReservationModel.countDocuments = originalResCount;
    });

    await t.test('propagates error when space lookup fails', async () => {
        (SpaceModel.find as any) = () => { throw new Error('dumpster fire'); };

        await assert.rejects(
            async () => await service.getPopularity(),
            { message: 'dumpster fire' }
        );

        SpaceModel.find = originalSpaceFind;
    });

    await t.test('propagates error when countDocuments fails', async () => {
        (SpaceModel.find as any) = (query: any) => ({ select: (_: any) => [{ _id: 's1', name: 'X' }] });
        (ReservationModel.countDocuments as any) = async () => { throw new Error('count bad'); };

        await assert.rejects(
            async () => await service.getPopularity(),
            { message: 'count bad' }
        );

        SpaceModel.find = originalSpaceFind;
        ReservationModel.countDocuments = originalResCount;
    });
});


test('StatsService - getRevenue', async (t) => {
    const service = new StatsService();

    await t.test('computes revenue based on confirmed reservations', async () => {
        // we expect service to fetch active spaces including pricePerHour and then
        // calculate revenue from reservation durations
        (SpaceModel.find as any) = (query: any) => ({
            select: (_: any) => [
                { _id: 'sA', name: 'Alpha', pricePerHour: 50 },
                { _id: 'sB', name: 'Beta', pricePerHour: 50 }
            ]
        });

        // stub ReservationModel.find to return sample reservations with 1h duration
        (ReservationModel.find as any) = async (q: any) => {
            if (q.spaceId === 'sA') {
                return [{ startTime: new Date(2023,0,1,10), endTime: new Date(2023,0,1,11) }];
            }
            if (q.spaceId === 'sB') {
                const arr: any[] = [];
                for (let i = 0; i < 5; i++) {
                    arr.push({ startTime: new Date(2023,0,1,10), endTime: new Date(2023,0,1,11) });
                }
                return arr;
            }
            return [];
        };

        const res = await service.getRevenue();
        assert.deepStrictEqual(res, [
            { spaceId: 'sA', name: 'Alpha', revenue: 50 },
            { spaceId: 'sB', name: 'Beta', revenue: 250 }
        ]);

        SpaceModel.find = originalSpaceFind;
        ReservationModel.find = originalResFind;
    });

    await t.test('returns empty array when no active spaces', async () => {
        (SpaceModel.find as any) = (query: any) => ({ select: (_: any) => [] });
        const res = await service.getRevenue();
        assert.deepStrictEqual(res, []);
        SpaceModel.find = originalSpaceFind;
    });

    await t.test('propagates error from space lookup', async () => {
        (SpaceModel.find as any) = () => { throw new Error('space fail'); };
        await assert.rejects(async () => await service.getRevenue(), { message: 'space fail' });
        SpaceModel.find = originalSpaceFind;
    });

    await t.test('propagates error from reservation lookup', async () => {
        (SpaceModel.find as any) = (query: any) => ({ select: (_: any) => [{ _id: 's1', name: 'X', pricePerHour: 10 }] });
        (ReservationModel.find as any) = () => { throw new Error('find oops'); };
        await assert.rejects(async () => await service.getRevenue(), { message: 'find oops' });
        SpaceModel.find = originalSpaceFind;
        ReservationModel.find = originalResFind;
    });
});
