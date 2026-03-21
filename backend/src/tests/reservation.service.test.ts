import test from 'node:test';
import assert from 'node:assert';

import { ReservationService } from '../services/reservation.service';
import { ReservationModel } from '../schemas/reservation.schema';
import { SpaceElementModel } from '../schemas/space-element.schema';
import { SpaceModel } from '../schemas/space.schema';
import mongoose from 'mongoose';

const origResCount = ReservationModel.countDocuments;
const origResFindOne = ReservationModel.findOne;
const origResFind = ReservationModel.find;
const origResFindById = ReservationModel.findById;
const origResPrototypeSave = ReservationModel.prototype.save;
const origSpaceFindById = SpaceModel.findById;
const origSpaceFind = SpaceModel.find;
const origSpaceFindOne = SpaceModel.findOne;
const origElFindById = SpaceElementModel.findById;
const origElFind = SpaceElementModel.find;

const validId = () => new mongoose.Types.ObjectId().toString();

const now = new Date();
const future = new Date(now.getTime() + 24 * 60 * 60 * 1000);

test('ReservationService - createReservation', async (t) => {
    const service = new ReservationService();

    await t.test('rejects invalid ids', async () => {
        await assert.rejects(
            async () => await service.createReservation('bad', 'also', 'no', now, now),
            { message: "Nevalidni ID-ovi za rezervaciju." }
        );
    });

    await t.test('start must be before end', async () => {
        const same = new Date();
        await assert.rejects(
            async () => await service.createReservation(validId(), validId(), validId(), same, same),
            { message: "Početak rezervacije mora biti pre kraja." }
        );
    });

    await t.test('must be in the future', async () => {
        const past = new Date(now.getTime() - 60000);
        await assert.rejects(
            async () => await service.createReservation(validId(), validId(), validId(), past, new Date(past.getTime() + 3600000)),
            { message: "Rezervacija mora biti u budućnosti." }
        );
    });

    await t.test('must be within one day', async () => {
        const s = new Date(future.getTime());
        const e = new Date(future.getTime() + 25 * 60 * 60 * 1000);
        await assert.rejects(
            async () => await service.createReservation(validId(), validId(), validId(), s, e),
            { message: "Rezervacija mora biti unutar jednog dana." }
        );
    });

    await t.test('space must exist', async () => {
        (SpaceModel.findById as any) = async () => null;
        await assert.rejects(
            async () => await service.createReservation(validId(), validId(), validId(), future, new Date(future.getTime() + 1000)),
            { message: "Prostor ne postoji." }
        );
        SpaceModel.findById = origSpaceFindById;
    });

    await t.test('element must exist and belong to space', async () => {
        const sid = validId();
        (SpaceModel.findById as any) = async () => ({ _id: sid, maxViolations: 5 });
        (SpaceElementModel.findById as any) = async () => null;
        await assert.rejects(
            async () => await service.createReservation(validId(), sid, validId(), future, new Date(future.getTime() + 1000)),
            { message: "Element ne pripada izabranom prostoru." }
        );
        (SpaceElementModel.findById as any) = async () => ({ spaceId: new mongoose.Types.ObjectId() });
        await assert.rejects(
            async () => await service.createReservation(validId(), sid, validId(), future, new Date(future.getTime() + 1000)),
            { message: "Element ne pripada izabranom prostoru." }
        );
        SpaceModel.findById = origSpaceFindById;
        SpaceElementModel.findById = origElFindById;
    });

    await t.test('no-show count violation', async () => {
        const sid = validId();
        const mid = validId();
        const eid = validId();
        (SpaceModel.findById as any) = async () => ({ _id: sid, maxViolations: 2 });
        (SpaceElementModel.findById as any) = async () => ({ spaceId: new mongoose.Types.ObjectId(sid) });
        (ReservationModel.countDocuments as any) = async () => 2;

        await assert.rejects(
            async () => await service.createReservation(mid, sid, eid, future, new Date(future.getTime() + 1000)),
            { message: "Korisnik više ne može da koristi taj prostor zbog previše nedolazaka." }
        );

        ReservationModel.countDocuments = origResCount;
        SpaceModel.findById = origSpaceFindById;
        SpaceElementModel.findById = origElFindById;
    });

    await t.test('overlap detection', async () => {
        const sid = validId();
        const mid = validId();
        const eid = validId();
        (SpaceModel.findById as any) = async () => ({ _id: sid, maxViolations: 5 });
        (SpaceElementModel.findById as any) = async () => ({ spaceId: new mongoose.Types.ObjectId(sid) });
        (ReservationModel.countDocuments as any) = async () => 0;
        let callIndex = 0;
        (ReservationModel.findOne as any) = async () => {
            callIndex++;
            return callIndex === 1 ? { _id: 'foo' } : null;
        };

        await assert.rejects(
            async () => await service.createReservation(mid, sid, eid, future, new Date(future.getTime() + 1000)),
            { message: "Već postoji rezervacija u tom terminu." }
        );

        ReservationModel.findOne = origResFindOne;
        SpaceModel.findById = origSpaceFindById;
        SpaceElementModel.findById = origElFindById;
        ReservationModel.countDocuments = origResCount;
    });

    await t.test('member can create overlapping reservation on different element', async () => {
        const sid = validId();
        const mid = validId();
        const eid = validId();
        let saved: any = null;

        (SpaceModel.findById as any) = async () => ({ _id: sid, maxViolations: 5 });
        (SpaceElementModel.findById as any) = async () => ({ _id: eid, spaceId: new mongoose.Types.ObjectId(sid), type: 'office', capacity: 1 });
        (ReservationModel.countDocuments as any) = async () => 0;
        (ReservationModel.findOne as any) = async (query: any) => {
            if (query.memberId && !query.elementId) {
                throw new Error('Global member overlap check should not be used.');
            }
            return null;
        };
        (ReservationModel.prototype.save as any) = async function(this: any) { saved = this; };

        const result = await service.createReservation(mid, sid, eid, future, new Date(future.getTime() + 1000));
        assert.strictEqual(result.message, "Rezervacija je kreirana.");
        assert.strictEqual(saved.memberId.toString(), mid);
        assert.strictEqual(saved.elementId.toString(), eid);

        ReservationModel.prototype.save = origResPrototypeSave;
        ReservationModel.findOne = origResFindOne;
        ReservationModel.countDocuments = origResCount;
        SpaceModel.findById = origSpaceFindById;
        SpaceElementModel.findById = origElFindById;
    });

    await t.test('member cannot create overlapping reservation for same element', async () => {
        const sid = validId();
        const mid = validId();
        const eid = validId();

        (SpaceModel.findById as any) = async () => ({ _id: sid, maxViolations: 5 });
        (SpaceElementModel.findById as any) = async () => ({ _id: eid, spaceId: new mongoose.Types.ObjectId(sid), type: 'office', capacity: 1 });
        (ReservationModel.countDocuments as any) = async () => 0;

        let callIndex = 0;
        (ReservationModel.findOne as any) = async () => {
            callIndex++;
            return callIndex === 1 ? null : { _id: 'member-existing-on-same-element' };
        };

        await assert.rejects(
            async () => await service.createReservation(mid, sid, eid, future, new Date(future.getTime() + 1000)),
            { message: "Već imate rezervaciju za ovaj element u izabranom terminu." }
        );

        ReservationModel.findOne = origResFindOne;
        ReservationModel.countDocuments = origResCount;
        SpaceModel.findById = origSpaceFindById;
        SpaceElementModel.findById = origElFindById;
    });

    await t.test('success case', async () => {
        const sid = validId();
        const mid = validId();
        const eid = validId();
        let saved: any = null;
        (SpaceModel.findById as any) = async () => ({ _id: sid, maxViolations: 5 });
        (SpaceElementModel.findById as any) = async () => ({ _id: eid, spaceId: new mongoose.Types.ObjectId(sid) });
        (ReservationModel.countDocuments as any) = async () => 0;
        let callIndex = 0;
        (ReservationModel.findOne as any) = async () => {
            callIndex++;
            return null;
        };
        (ReservationModel.prototype.save as any) = async function(this: any) { saved = this; };

        const result = await service.createReservation(mid, sid, eid, future, new Date(future.getTime() + 1000));
        assert.strictEqual(result.message, "Rezervacija je kreirana.");
        assert.strictEqual(saved.memberId.toString(), mid);
        assert.strictEqual(saved.spaceId.toString(), sid);
        assert.strictEqual(saved.elementId.toString(), eid);
        assert.strictEqual(saved.status, 'pending');

        ReservationModel.prototype.save = origResPrototypeSave;
        ReservationModel.countDocuments = origResCount;
        ReservationModel.findOne = origResFindOne;
        SpaceModel.findById = origSpaceFindById;
        SpaceElementModel.findById = origElFindById;
    });

    await t.test('open_space allows overlap until capacity is reached', async () => {
        const sid = validId();
        const mid = validId();
        const eid = validId();
        const altEid = validId();
        let saved: any = null;

        (SpaceModel.findById as any) = async () => ({ _id: sid, maxViolations: 5 });
        (SpaceElementModel.findById as any) = async () => ({ _id: eid, spaceId: new mongoose.Types.ObjectId(sid), type: 'open_space', capacity: 2 });
        (SpaceElementModel.find as any) = async () => ([
            { _id: new mongoose.Types.ObjectId(eid), capacity: 2 },
            { _id: new mongoose.Types.ObjectId(altEid), capacity: 2 }
        ]);
        let callIndex = 0;
        (ReservationModel.countDocuments as any) = async () => {
            callIndex++;
            return callIndex === 1 ? 0 : 1;
        };
        (ReservationModel.findOne as any) = async () => null;
        (ReservationModel.prototype.save as any) = async function(this: any) { saved = this; };

        const result = await service.createReservation(mid, sid, eid, future, new Date(future.getTime() + 1000));
        assert.strictEqual(result.message, "Rezervacija je kreirana.");
        assert.strictEqual(saved.memberId.toString(), mid);
        assert.strictEqual(saved.spaceId.toString(), sid);
        assert.strictEqual(saved.elementId.toString(), eid);

        ReservationModel.prototype.save = origResPrototypeSave;
        ReservationModel.countDocuments = origResCount;
        ReservationModel.findOne = origResFindOne;
        SpaceModel.findById = origSpaceFindById;
        SpaceElementModel.find = origElFind;
        SpaceElementModel.findById = origElFindById;
    });

    await t.test('open_space rejects reservation when capacity is full', async () => {
        const sid = validId();
        const mid = validId();
        const eid = validId();
        const altEid = validId();

        (SpaceModel.findById as any) = async () => ({ _id: sid, maxViolations: 5 });
        (SpaceElementModel.findById as any) = async () => ({ _id: eid, spaceId: new mongoose.Types.ObjectId(sid), type: 'open_space', capacity: 2 });
        (SpaceElementModel.find as any) = async () => ([
            { _id: new mongoose.Types.ObjectId(eid), capacity: 2 },
            { _id: new mongoose.Types.ObjectId(altEid), capacity: 1 }
        ]);
        let callIndex = 0;
        (ReservationModel.countDocuments as any) = async () => {
            callIndex++;
            if (callIndex === 1) return 0;
            if (callIndex === 2) return 2;
            return 1;
        };
        (ReservationModel.findOne as any) = async () => null;

        await assert.rejects(
            async () => await service.createReservation(mid, sid, eid, future, new Date(future.getTime() + 1000)),
            { message: "Termin je popunjen." }
        );

        ReservationModel.findOne = origResFindOne;
        ReservationModel.countDocuments = origResCount;
        SpaceModel.findById = origSpaceFindById;
        SpaceElementModel.find = origElFind;
        SpaceElementModel.findById = origElFindById;
    });

    await t.test('open_space selects another element when requested one is full', async () => {
        const sid = validId();
        const mid = validId();
        const fullEid = validId();
        const freeEid = validId();
        let saved: any = null;

        (SpaceModel.findById as any) = async () => ({ _id: sid, maxViolations: 5 });
        (SpaceElementModel.findById as any) = async () => ({ _id: fullEid, spaceId: new mongoose.Types.ObjectId(sid), type: 'open_space', capacity: 1 });
        (SpaceElementModel.find as any) = async () => ([
            { _id: new mongoose.Types.ObjectId(fullEid), capacity: 1 },
            { _id: new mongoose.Types.ObjectId(freeEid), capacity: 2 }
        ]);

        (ReservationModel.countDocuments as any) = async (query: any) => {
            if (query.status === 'no_show') return 0;
            if (query.elementId.toString() === fullEid) return 1;
            if (query.elementId.toString() === freeEid) return 0;
            return 0;
        };
        (ReservationModel.findOne as any) = async () => null;
        (ReservationModel.prototype.save as any) = async function(this: any) { saved = this; };

        const result = await service.createReservation(mid, sid, fullEid, future, new Date(future.getTime() + 1000));
        assert.strictEqual(result.message, "Rezervacija je kreirana.");
        assert.strictEqual(saved.elementId.toString(), freeEid);

        ReservationModel.prototype.save = origResPrototypeSave;
        ReservationModel.findOne = origResFindOne;
        ReservationModel.countDocuments = origResCount;
        SpaceModel.findById = origSpaceFindById;
        SpaceElementModel.find = origElFind;
        SpaceElementModel.findById = origElFindById;
    });
});


test('ReservationService - getCalendarEvents', async (t) => {
    const service = new ReservationService();
    await t.test('forwards correct query with elementId', async () => {
        const s = validId();
        const e = validId();
        const start = new Date();
        const end = new Date(start.getTime() + 60 * 60 * 1000);
        (ReservationModel.find as any) = (query: any) => {
            assert.deepStrictEqual(query, {
                spaceId: s,
                elementId: e,
                status: { $ne: 'canceled' }
            });
            return {
                select: (_: any) => [
                    { startTime: new Date(start.getTime() + 5 * 60 * 1000), endTime: new Date(start.getTime() + 25 * 60 * 1000) },
                    { startTime: new Date(end.getTime() + 5 * 60 * 1000), endTime: new Date(end.getTime() + 30 * 60 * 1000) }
                ]
            };
        };
        const res = await service.getCalendarEvents(s, e, start, end);
        assert.strictEqual(res.length, 1);
        ReservationModel.find = origResFind;
    });

    await t.test('queries by type when elementId is null', async () => {
        const s = validId();
        const el1 = new mongoose.Types.ObjectId();
        const el2 = new mongoose.Types.ObjectId();
        const start = new Date();
        const end = new Date(start.getTime() + 60 * 60 * 1000);
        (SpaceElementModel.find as any) = async (query: any) => {
            assert.strictEqual(query.spaceId, s);
            assert.strictEqual(query.type, 'open_space');
            return [{ _id: el1 }, { _id: el2 }];
        };
        (ReservationModel.find as any) = (query: any) => {
            assert.strictEqual(query.spaceId, s);
            assert.deepStrictEqual(query.elementId, { $in: [el1, el2] });
            assert.deepStrictEqual(query.status, { $ne: 'canceled' });
            return {
                select: (_: any) => [
                    { startTime: new Date(start.getTime() + 10 * 60 * 1000), endTime: new Date(start.getTime() + 20 * 60 * 1000) },
                    { startTime: new Date(end.getTime() + 10 * 60 * 1000), endTime: new Date(end.getTime() + 20 * 60 * 1000) }
                ]
            };
        };
        const res = await service.getCalendarEvents(s, null, start, end, 'open_space');
        assert.strictEqual(res.length, 1);
        SpaceElementModel.find = origElFind;
        ReservationModel.find = origResFind;
    });
});


test('ReservationService - getMemberReservations', async (t) => {
    const service = new ReservationService();
    await t.test('calls find/populate/sort/exec', async () => {
        const mid = validId();
        (ReservationModel.find as any) = (query: any) => {
            assert.deepStrictEqual(query, { memberId: mid });
            return {
                populate: (_p: any, _f: any) => ({ sort: (_s: any) => ({ exec: async () => ['ok'] }) })
            };
        };
        const res = await service.getMemberReservations(mid);
        assert.deepStrictEqual(res, ['ok']);
        ReservationModel.find = origResFind;
    });
});


test('ReservationService - cancelReservation', async (t) => {
    const service = new ReservationService();
    await t.test('not found or wrong member', async () => {
        (ReservationModel.findById as any) = async () => null;
        await assert.rejects(
            async () => await service.cancelReservation(validId(), validId()),
            { message: "Rezervacija nije pronađena." }
        );
        (ReservationModel.findById as any) = async () => ({ memberId: new mongoose.Types.ObjectId().toString(), startTime: now });
        await assert.rejects(
            async () => await service.cancelReservation('x', validId()),
            { message: "Rezervacija nije pronađena." }
        );
        ReservationModel.findById = origResFindById;
    });

    await t.test('less than 12h before start', async () => {
        const resObj: any = { memberId: validId(), startTime: new Date(now.getTime() + 1 * 60 * 60 * 1000), save: async function(){} };
        (ReservationModel.findById as any) = async () => resObj;
        await assert.rejects(
            async () => await service.cancelReservation(resObj.memberId, validId()),
            { message: "Rezervacije na manje od 12 sati se ne mogu otkazati." }
        );
        ReservationModel.findById = origResFindById;
    });

    await t.test('success updates status', async () => {
        const future = new Date(now.getTime() + 24 * 60 * 60 * 1000);
        let saved: any = null;
        const resObj: any = { memberId: validId(), startTime: future, status: 'pending', save: async function() { saved = this; } };
        (ReservationModel.findById as any) = async () => resObj;
        const result = await service.cancelReservation(resObj.memberId, validId());
        assert.strictEqual(result.message, "Rezervacija je otkazana.");
        assert.strictEqual(saved.status, 'canceled');
        ReservationModel.findById = origResFindById;
    });
});


test('ReservationService - getManagedReservations', async (t) => {
    const service = new ReservationService();
    await t.test('returns sorted results', async () => {
        const mid = validId();
        const spaces = [{ _id: 's1' }];
        (SpaceModel.find as any) = async (q: any) => { assert.deepStrictEqual(q, { managerId: mid }); return spaces; };
        (ReservationModel.find as any) = (q: any) => {
            assert.deepStrictEqual(q, { spaceId: { $in: ['s1'] } });
            return { sort: (_s: any) => ['r'] };
        };
        const res = await service.getManagedReservations(mid);
        assert.deepStrictEqual(res, ['r']);
        SpaceModel.find = origSpaceFind;
        ReservationModel.find = origResFind;
    });

    await t.test('propagates error', async () => {
        (SpaceModel.find as any) = async () => { throw new Error('db bad'); };
        await assert.rejects(
            async () => await service.getManagedReservations(validId()),
            { message: "db bad" }
        );
        SpaceModel.find = origSpaceFind;
    });
});


test('ReservationService - updateAttendance', async (t) => {
    const service = new ReservationService();
    await t.test('reservation missing', async () => {
        (ReservationModel.findById as any) = async () => null;
        await assert.rejects(
            async () => await service.updateAttendance(validId(), validId(), 'confirmed'),
            { message: "Rezervacija nije pronađena." }
        );
        ReservationModel.findById = origResFindById;
    });

    await t.test('unauthorized manager', async () => {
        const resObj: any = { spaceId: validId(), startTime: now, save: async function(){} };
        (ReservationModel.findById as any) = async () => resObj;
        (SpaceModel.findOne as any) = async () => null;
        await assert.rejects(
            async () => await service.updateAttendance('mgr', validId(), 'confirmed'),
            { message: "Niste ovlašćeni menadžer." }
        );
        ReservationModel.findById = origResFindById;
        SpaceModel.findOne = origSpaceFindOne;
    });

    await t.test('too early to record attendance', async () => {
        const start = new Date(now.getTime() + 24 * 60 * 60 * 1000); 
        
        const resObj: any = { 
            spaceId: validId(), 
            startTime: start, 
            status: 'pending', 
            save: async function(){} 
        };
        
        (ReservationModel.findById as any) = async () => resObj;
        (SpaceModel.findOne as any) = async () => ({ _id: validId(), managerId: 'mgr' });

        await assert.rejects(
            async () => await service.updateAttendance('mgr', validId(), 'no_show'),
            { message: "Opcija dostupna 10 minuta po započetom terminu." }
        );
        
        ReservationModel.findById = origResFindById;
        SpaceModel.findOne = origSpaceFindOne;
    });

    await t.test('success records attendance', async () => {
        const start = new Date(now.getTime() - 5 * 60 * 60 * 1000);
        
        let saved: any = null;
        const resObj: any = { 
            spaceId: validId(), 
            startTime: start, 
            status: 'pending', 
            save: async function() { saved = this; } 
        };

        (ReservationModel.findById as any) = async () => resObj;
        (SpaceModel.findOne as any) = async () => ({ 
            _id: validId(), 
            managerId: 'mgr',
            maxViolations: 3
        });

        const result = await service.updateAttendance('mgr', validId(), 'confirmed');
        
        assert.strictEqual(result.message, "Prisustvo evidentirano.");
        assert.strictEqual(saved.status, 'confirmed');
        
        ReservationModel.findById = origResFindById;
        SpaceModel.findOne = origSpaceFindOne;
    });
});


test('ReservationService - moveReservation', async (t) => {
    const service = new ReservationService();

    await t.test('reservation not found', async () => {
        (ReservationModel.findById as any) = async () => null;
        await assert.rejects(
            async () => await service.moveReservation('mgr', validId(), now, new Date(), undefined),
            { message: "Rezervacija nije pronađena." }
        );
        ReservationModel.findById = origResFindById;
    });

    await t.test('unauthorized manager', async () => {
        const resObj: any = { spaceId: validId(), elementId: validId(), startTime: now, endTime: now, save: async function(){} };
        (ReservationModel.findById as any) = async () => resObj;
        (SpaceModel.findOne as any) = async () => null;
        await assert.rejects(
            async () => await service.moveReservation('mgr', validId(), now, new Date()),
            { message: "Niste ovlašćeni menadžer." }
        );
        ReservationModel.findById = origResFindById;
        SpaceModel.findOne = origSpaceFindOne;
    });

    await t.test('element type mismatch', async () => {
        const resObj: any = { spaceId: validId(), elementId: validId(), startTime: now, endTime: now, save: async function(){} };
        const newE = validId();
        (ReservationModel.findById as any) = async () => resObj;
        (SpaceModel.findOne as any) = async () => ({ _id: validId(), managerId: 'mgr' });
        (SpaceElementModel.findById as any) = async (id: any) => ({ type: id === resObj.elementId ? 'office' : 'open_space' });
        await assert.rejects(
            async () => await service.moveReservation('mgr', validId(), now, new Date(), newE),
            { message: "Pomeranje dozvoljeno samo unutar istog tipa elementa." }
        );
        ReservationModel.findById = origResFindById;
        SpaceModel.findOne = origSpaceFindOne;
        SpaceElementModel.findById = origElFindById;
    });

    await t.test('overlap prevents move', async () => {
        const reservationId = validId();
        const resObj: any = { _id: reservationId, spaceId: validId(), elementId: validId(), startTime: now, endTime: now, save: async function(){} };
        (ReservationModel.findById as any) = async () => resObj;
        (SpaceModel.findOne as any) = async () => ({ _id: validId(), managerId: 'mgr' });
        (ReservationModel.findOne as any) = async () => ({ _id: 'other' });
        await assert.rejects(
            async () => await service.moveReservation('mgr', reservationId, now, new Date()),
            { message: "Termin je zauzet." }
        );
        ReservationModel.findById = origResFindById;
        SpaceModel.findOne = origSpaceFindOne;
        ReservationModel.findOne = origResFindOne;
    });

    await t.test('successful move', async () => {
        const reservationId = validId();
        const resObj: any = { _id: reservationId, spaceId: validId(), elementId: new mongoose.Types.ObjectId(), startTime: now, endTime: now, save: async function(){} };
        let saved: any = null;
        resObj.save = async function() { saved = this; };
        (ReservationModel.findById as any) = async () => resObj;
        (SpaceModel.findOne as any) = async () => ({ _id: validId(), managerId: 'mgr' });
        (ReservationModel.findOne as any) = async () => null;
        const newStart = new Date(now.getTime() + 3600000);
        const newEnd = new Date(now.getTime() + 7200000);
        const result = await service.moveReservation('mgr', reservationId, newStart, newEnd);
        assert.strictEqual(result.message, "Termin pomeren.");
        assert.strictEqual(saved.startTime, newStart);
        assert.strictEqual(saved.endTime, newEnd);
        ReservationModel.findById = origResFindById;
        SpaceModel.findOne = origSpaceFindOne;
        ReservationModel.findOne = origResFindOne;
    });
});
