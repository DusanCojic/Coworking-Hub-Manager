import test from 'node:test';
import assert from 'node:assert';

import { SpaceService } from '../services/space.service';
import { SpaceModel } from '../schemas/space.schema';
import { SpaceElementModel } from '../schemas/space-element.schema';
import { ReviewModel } from '../schemas/review.schema';
import { ReactionModel } from '../schemas/reaction.schema';
import { ReservationModel } from '../schemas/reservation.schema';
import { UserModel } from '../schemas/user.schema';


const originalCountDocuments = SpaceModel.countDocuments;
const originalFind = SpaceModel.find;
const originalDistinct = SpaceModel.distinct;
const originalFindById = SpaceModel.findById;
const originalFindOne = SpaceModel.findOne;
const originalFindByIdAndUpdate = SpaceModel.findByIdAndUpdate;
const originalInsertMany = SpaceElementModel.insertMany;
const originalDeleteMany = SpaceElementModel.deleteMany;
const originalSpaceElementFind = SpaceElementModel.find;
const originalReviewFind = ReviewModel.find;
const originalReviewCount: any = ReviewModel.countDocuments;
const originalReactionCount: any = ReactionModel.countDocuments;
const originalReservationCount: any = ReservationModel.countDocuments;
const originalUserFindById = UserModel.findById;


test('SpaceService - getCountAndTop5', async (t) => {
    const service = new SpaceService();

    await t.test('returns counts and spaces when everything works', async () => {
        (SpaceModel.countDocuments as any) = async () => 42;

        // stub spaces with some image paths so transformSpace has something to work on
        (SpaceModel.find as any) = (query: any) => ({
            sort: (_: any) => ({
                limit: async (_n: number) => [
                    { name: 'A', mainImage: '/uploads/space_images/a.jpg', gallery: ['/uploads/space_images/x.png'] },
                    { name: 'B', mainImage: 'http://external/image.jpg', gallery: [] }
                ]
            })
        });

        const result = await service.getCountAndTop5();
        assert.strictEqual(result.totalSpaces, 42);

        const expected = [
            { name: 'A', mainImage: 'http://localhost:4000/uploads/space_images/a.jpg', gallery: ['http://localhost:4000/uploads/space_images/x.png'] },
            { name: 'B', mainImage: 'http://external/image.jpg', gallery: [] }
        ];
        assert.deepStrictEqual(result.topSpaces, expected);

        SpaceModel.countDocuments = originalCountDocuments;
        SpaceModel.find = originalFind;
    });

    await t.test('throws error when underlying query fails', async () => {
        (SpaceModel.countDocuments as any) = async () => { throw new Error('db fail'); };

        await assert.rejects(
            async () => await service.getCountAndTop5(),
            { message: "Greška pri dobavljanju podataka za početnu stranu: db fail" }
        );

        SpaceModel.countDocuments = originalCountDocuments;
    });
});


test('SpaceService - getActiveCities', async (t) => {
    const service = new SpaceService();

    await t.test('returns sorted list of cities', async () => {
        (SpaceModel.distinct as any) = async () => ['Zagreb', 'Beograd', 'Novi Sad'];

        const cities = await service.getActiveCities();
        assert.deepStrictEqual(cities, ['Beograd', 'Novi Sad', 'Zagreb']);

        SpaceModel.distinct = originalDistinct;
    });

    await t.test('throws error if distinct fails', async () => {
        (SpaceModel.distinct as any) = async () => { throw new Error('fail'); };

        await assert.rejects(
            async () => await service.getActiveCities(),
            { message: "Greska prilikom dohvatanja liste gradova: fail" }
        );

        SpaceModel.distinct = originalDistinct;
    });
});


test('SpaceService - searchSpaces', async (t) => {
    const service = new SpaceService();

    const sampleSpaces = [
        { _id: '1', name: 'Alpha', city: 'A', mainImage: '/uploads/space_images/a.jpg', gallery: ['/uploads/space_images/a1.jpg'] },
        { _id: '2', name: 'Beta', city: 'B', mainImage: 'http://external/b.jpg', gallery: [] }
    ];
    const transformedSpaces = sampleSpaces.map(s => (service as any).transformSpace(s));

    await t.test('no filters returns all active spaces', async () => {
        (SpaceModel.find as any) = async (query: any) => {
            assert.deepStrictEqual(query, { status: 'active' });
            return sampleSpaces;
        };

        const res = await service.searchSpaces({}, undefined);
        assert.deepStrictEqual(res, transformedSpaces);

        SpaceModel.find = originalFind;
    });

    await t.test('name filter is applied case-insensitively', async () => {
        (SpaceModel.find as any) = async (query: any) => {
            assert.strictEqual(query.name.$regex, 'alp');
            return sampleSpaces;
        };

        await service.searchSpaces({ name: 'alp' });

        SpaceModel.find = originalFind;
    });

    await t.test('city filter with array', async () => {
        (SpaceModel.find as any) = async (query: any) => {
            assert.deepStrictEqual(query, { status: 'active', city: { $in: ['A'] } });
            return sampleSpaces;
        };

        await service.searchSpaces({ cities: ['A'] });

        SpaceModel.find = originalFind;
    });

    await t.test('member filter with type and capacity narrows spaces', async () => {
        (SpaceModel.find as any) = async () => sampleSpaces;
        (SpaceElementModel.find as any) = async (query: any) => {
            assert.strictEqual(query.type, 'office');
            assert.ok(query.capacity.$gte === 10);
            return [ { spaceId: '1' } ];
        };

        const res = await service.searchSpaces({ type: 'office', capacity: 10 }, 'member');
        assert.deepStrictEqual(res, [transformedSpaces[0]]);

        SpaceModel.find = originalFind;
        SpaceElementModel.find = originalSpaceElementFind;
    });

    await t.test('member filter with type but no matching elements yields empty array', async () => {
        (SpaceModel.find as any) = async () => sampleSpaces;
        (SpaceElementModel.find as any) = async () => [];

        const res = await service.searchSpaces({ type: 'office', capacity: 5 }, 'member');
        assert.deepStrictEqual(res, []);

        SpaceModel.find = originalFind;
        SpaceElementModel.find = originalSpaceElementFind;
    });
});


test('SpaceService - getSpaceDetails', async (t) => {
    const service = new SpaceService();

    await t.test('throws if space not found', async () => {
        (SpaceModel.findById as any) = async () => null;

        await assert.rejects(
            async () => await service.getSpaceDetails('missing'),
            { message: "Prostor nije pronađen." }
        );

        SpaceModel.findById = originalFindById;
    });

    await t.test('returns space and last comments', async () => {
        const fakeSpace = { _id: '1', name: 'X', mainImage: '/foo.jpg', gallery: [] };

        (SpaceModel.findById as any) = async () => fakeSpace;
        (UserModel.findById as any) = async () => ({
            _id: 'm1',
            firstName: 'Marko',
            lastName: 'Marković',
            username: 'marko.manager'
        });
        (ReviewModel.find as any) = (query: any) => ({
            sort: (_: any) => ({ limit: async (_n: number) => [{ text: 'ok' }] })
        });

        const result = await service.getSpaceDetails('1');
        const expectedSpace = (service as any).transformSpace(fakeSpace);
        assert.deepStrictEqual(result.space, {
            ...expectedSpace,
            manager: {
                id: 'm1',
                fullName: 'Marko Marković',
                username: 'marko.manager'
            }
        });
        assert.deepStrictEqual(result.lastComments, [{ text: 'ok' }]);

        SpaceModel.findById = originalFindById;
        UserModel.findById = originalUserFindById;
        ReviewModel.find = originalReviewFind;
    });
});


test('SpaceService - createSpace', async (t) => {
    const service = new SpaceService();

    await t.test('fails if mainImage is missing', async () => {
        const data: any = { elements: [{ type: 'open_space', capacity: 5 }] };

        // stub manager lookup so companyName is available
        (UserModel.findById as any) = async () => ({ companyName: 'Comp' });

        await assert.rejects(
            async () => await service.createSpace('m1', data),
            { message: "Glavna slika prostora je obavezna." }
        );

        UserModel.findById = originalUserFindById;
    });

    await t.test('fails if no sufficiently large open_space element', async () => {
        const data: any = { 
            elements: [{ type: 'office', capacity: 3 }],
            mainImage: '/uploads/space_images/placeholder.jpg'
        };

        (UserModel.findById as any) = async () => ({ companyName: 'Comp' });

        await assert.rejects(
            async () => await service.createSpace('m1', data),
            { message: "Prostor mora imati bar jedan otvoreni prostor sa najmanje 5 stolova." }
        );

        UserModel.findById = originalUserFindById;
    });

    await t.test('fails if office and conference room names are not unique', async () => {
        const data: any = {
            elements: [
                { type: 'open_space', capacity: 5, name: 'Desk zona' },
                { type: 'office', capacity: 3, name: 'Sala A' },
                { type: 'conference_room', capacity: 8, name: ' sala a ' }
            ],
            mainImage: '/uploads/space_images/placeholder.jpg'
        };

        (UserModel.findById as any) = async () => ({ companyName: 'Comp' });

        await assert.rejects(
            async () => await service.createSpace('m1', data),
            { message: "Sve kancelarije i konferencijske sale moraju imati jedinstvena imena." }
        );

        UserModel.findById = originalUserFindById;
    });

    await t.test('successfully saves space and elements (and keeps image paths)', async () => {
        const data: any = { 
            elements: [{ type: 'open_space', capacity: 5 }],
            mainImage: '/uploads/space_images/main.jpg',
            gallery: ['/uploads/space_images/a.jpg','/uploads/space_images/b.png']
        };
        
        let created: any = null;
        (SpaceModel.prototype.save as any) = async function(this: any) { created = this; return { _id: 'newid' }; };
        let inserted: any = null;
        (SpaceElementModel.insertMany as any) = async (elems: any) => { inserted = elems; };

        (UserModel.findById as any) = async () => ({ companyName: 'Comp' });

        const res = await service.createSpace('mid', data);
        assert.strictEqual(res.message, "Prostor je kreiran i poslat na odobrenje.");
        assert.ok(Array.isArray(inserted));
        assert.strictEqual(inserted[0].spaceId, 'newid');
        assert.strictEqual(created.mainImage, data.mainImage);
        assert.deepStrictEqual(created.gallery, data.gallery);

        SpaceElementModel.insertMany = originalInsertMany;
        SpaceModel.prototype.save = Object.getPrototypeOf(new SpaceModel()).save;
        UserModel.findById = originalUserFindById;
    });
});


test('SpaceService - updateSpace', async (t) => {
    const service = new SpaceService();

    await t.test('fails when manager does not own the space', async () => {
        (SpaceModel.findOne as any) = async () => null;

        await assert.rejects(
            async () => await service.updateSpace('m1', 's1', {}),
            { message: "Prostor nije pronađen ili nemate dozvolu za izmenu." }
        );

        SpaceModel.findOne = originalFindOne;
    });

    await t.test('fails when elements JSON string is invalid', async () => {
        (SpaceModel.findOne as any) = async () => ({ _id: 's1', managerId: 'm1' });

        await assert.rejects(
            async () => await service.updateSpace('m1', 's1', { elements: '{bad-json' }),
            { message: "Nevalidan format elemenata." }
        );

        SpaceModel.findOne = originalFindOne;
    });

    await t.test('fails when gallery has more than 5 images', async () => {
        (SpaceModel.findOne as any) = async () => ({ _id: 's1', managerId: 'm1' });

        await assert.rejects(
            async () => await service.updateSpace('m1', 's1', {
                elements: [{ type: 'open_space', capacity: 6, name: 'Open' }],
                gallery: ['1.jpg', '2.jpg', '3.jpg', '4.jpg', '5.jpg', '6.jpg']
            }),
            { message: "Galerija može imati najviše 5 slika." }
        );

        SpaceModel.findOne = originalFindOne;
    });

    await t.test('fails when office and conference room names are duplicated', async () => {
        (SpaceModel.findOne as any) = async () => ({ _id: 's1', managerId: 'm1' });

        await assert.rejects(
            async () => await service.updateSpace('m1', 's1', {
                elements: [
                    { type: 'open_space', capacity: 6, name: 'Open' },
                    { type: 'office', capacity: 2, name: 'Sala A' },
                    { type: 'conference_room', capacity: 10, name: ' sala a ' }
                ]
            }),
            { message: "Sve kancelarije i konferencijske sale moraju imati jedinstvena imena." }
        );

        SpaceModel.findOne = originalFindOne;
    });

    await t.test('fails when open_space with minimum capacity is missing', async () => {
        (SpaceModel.findOne as any) = async () => ({ _id: 's1', managerId: 'm1' });

        await assert.rejects(
            async () => await service.updateSpace('m1', 's1', {
                elements: [{ type: 'office', capacity: 2, name: 'Office 1' }]
            }),
            { message: "Prostor mora imati bar jedan otvoreni prostor sa najmanje 5 stolova." }
        );

        SpaceModel.findOne = originalFindOne;
    });

    await t.test('successfully updates basic data and replaces elements', async () => {
        (SpaceModel.findOne as any) = async () => ({ _id: 's1', managerId: 'm1' });

        let updatedPayload: any = null;
        (SpaceModel.findByIdAndUpdate as any) = async (_id: string, payload: any) => {
            updatedPayload = payload;
            return { _id };
        };

        let deletedFilter: any = null;
        (SpaceElementModel.deleteMany as any) = async (filter: any) => {
            deletedFilter = filter;
            return { acknowledged: true };
        };

        let insertedElements: any[] = [];
        (SpaceElementModel.insertMany as any) = async (elements: any[]) => {
            insertedElements = elements;
            return elements;
        };

        const response = await service.updateSpace('m1', 's1', {
            name: 'Novo Ime',
            city: 'Novi Sad',
            address: 'Nova 1',
            pricePerHour: 1200,
            mainImage: '/uploads/space_images/main-new.jpg',
            gallery: ['/uploads/space_images/g1.jpg', '/uploads/space_images/g2.jpg'],
            elements: JSON.stringify([
                { type: 'open_space', capacity: 8, name: 'Otvoreni prostor' },
                { type: 'office', capacity: 3, name: 'Office 1' },
                { type: 'conference_room', capacity: 10, name: 'Sala 1', equipment: 'TV' }
            ])
        });

        assert.strictEqual(response.message, 'Prostor je uspešno izmenjen.');
        assert.deepStrictEqual(updatedPayload, {
            name: 'Novo Ime',
            city: 'Novi Sad',
            address: 'Nova 1',
            pricePerHour: 1200,
            mainImage: '/uploads/space_images/main-new.jpg',
            gallery: ['/uploads/space_images/g1.jpg', '/uploads/space_images/g2.jpg']
        });
        assert.deepStrictEqual(deletedFilter, { spaceId: 's1' });
        assert.strictEqual(insertedElements.length, 3);
        assert.strictEqual(insertedElements[0].spaceId, 's1');

        SpaceModel.findOne = originalFindOne;
        SpaceModel.findByIdAndUpdate = originalFindByIdAndUpdate;
        SpaceElementModel.deleteMany = originalDeleteMany;
        SpaceElementModel.insertMany = originalInsertMany;
    });
});


test('SpaceService - approveSpace', async (t) => {
    const service = new SpaceService();

    await t.test('throws when space not found', async () => {
        (SpaceModel.findByIdAndUpdate as any) = async () => null;

        await assert.rejects(
            async () => await service.approveSpace('nope'),
            { message: "Prostor nije pronađen." }
        );

        SpaceModel.findByIdAndUpdate = originalFindByIdAndUpdate;
    });

    await t.test('returns message on success', async () => {
        (SpaceModel.findByIdAndUpdate as any) = async () => ({ status: 'active' });

        const res = await service.approveSpace('yes');
        assert.strictEqual(res.message, "Prostor je uspešno odobren i sada je vidljiv.");

        SpaceModel.findByIdAndUpdate = originalFindByIdAndUpdate;
    });
});


test('SpaceService - getSpacesByManager', async (t) => {
    const service = new SpaceService();

    await t.test('returns spaces with their elements', async () => {
        const spaces = [{ _id: 's1', toObject: () => ({ name: 'X' }) }];

        (SpaceModel.find as any) = async () => spaces;
        (SpaceElementModel.find as any) = async () => [{ type: 'office' }];

        const res = await service.getSpacesByManager('m');
        assert.strictEqual(res.length, 1);
        assert.deepStrictEqual(res[0].elements, [{ type: 'office' }]);

        SpaceModel.find = originalFind;
        SpaceElementModel.find = originalSpaceElementFind;
    });

    await t.test('propagates error from DB', async () => {
        (SpaceModel.find as any) = async () => { throw new Error('db bad'); };

        await assert.rejects(
            async () => await service.getSpacesByManager('m'),
            { message: "Greška pri dohvatanju prostora menadžera: db bad" }
        );

        SpaceModel.find = originalFind;
    });
});


test('SpaceService - addReview', async (t) => {
    const service = new SpaceService();

    await t.test('saves review when allowed', async () => {
        // user is allowed to comment
        (service as any).canUserComment = async () => true;

        let saved = false;
        (ReviewModel.prototype.save as any) = async function() { saved = true; return; };

        const res = await service.addReview('m','u','s1',{ text:'hi' });
        assert.strictEqual(res.message, "Recenzija uspešno dodata.");
        assert.strictEqual(saved, true);
    });

    await t.test('throws if user is not allowed to comment', async () => {
        (service as any).canUserComment = async () => false;

        await assert.rejects(
            async () => await service.addReview('m','u','s1',{ text:'hey' }),
            { message: "Korisnik ne može ostaviti recenziju za ovaj prostor." }
        );
    });
});

// new tests for like/dislike endpoints

test('SpaceService - likeSpace', async (t) => {
    const service = new SpaceService();

    await t.test('increments likes count when user can react', async () => {
        (service as any).canUserReact = async () => true;
        (ReactionModel.prototype.save as any) = async function() { return; };
        let updated: any = null;
        (SpaceModel.findByIdAndUpdate as any) = async (_id: any, data: any) => { updated = data; return { _id: _id }; };

        const res = await service.likeSpace('m1', 's1');
        assert.strictEqual(res.message, "Prostor je lajkovan.");
        assert.deepStrictEqual(updated, { $inc: { likes: 1 } });

        SpaceModel.findByIdAndUpdate = originalFindByIdAndUpdate;
    });

    await t.test('throws if user cannot react', async () => {
        (service as any).canUserReact = async () => false;

        await assert.rejects(
            async () => await service.likeSpace('m1', 's1'),
            { message: "Nemate pravo na lajkovanje ovog prostora." }
        );
    });

    await t.test('throws if space not found', async () => {
        (service as any).canUserReact = async () => true;
        (ReactionModel.prototype.save as any) = async function() { return; };
        (SpaceModel.findByIdAndUpdate as any) = async () => null;

        await assert.rejects(
            async () => await service.likeSpace('m1', 'missing'),
            { message: "Prostor nije pronađen." }
        );

        SpaceModel.findByIdAndUpdate = originalFindByIdAndUpdate;
    });
});


test('SpaceService - dislikeSpace', async (t) => {
    const service = new SpaceService();

    await t.test('increments dislikes count when user can react', async () => {
        (service as any).canUserReact = async () => true;
        (ReactionModel.prototype.save as any) = async function() { return; };
        let updated: any = null;
        (SpaceModel.findByIdAndUpdate as any) = async (_id: any, data: any) => { updated = data; return { _id: _id }; };

        const res = await service.dislikeSpace('m1', 's1');
        assert.strictEqual(res.message, "Prostor je dislajkovan.");
        assert.deepStrictEqual(updated, { $inc: { dislikes: 1 } });

        SpaceModel.findByIdAndUpdate = originalFindByIdAndUpdate;
    });

    await t.test('throws if user cannot react', async () => {
        (service as any).canUserReact = async () => false;

        await assert.rejects(
            async () => await service.dislikeSpace('m1', 's1'),
            { message: "Nemate pravo na dislajkovanje ovog prostora." }
        );
    });

    await t.test('throws if space not found', async () => {
        (service as any).canUserReact = async () => true;
        (ReactionModel.prototype.save as any) = async function() { return; };
        (SpaceModel.findByIdAndUpdate as any) = async () => null;

        await assert.rejects(
            async () => await service.dislikeSpace('m1', 'missing'),
            { message: "Prostor nije pronađen." }
        );

        SpaceModel.findByIdAndUpdate = originalFindByIdAndUpdate;
    });
});


test('SpaceService - getPendingSpaces', async (t) => {
    const service = new SpaceService();

    await t.test('returns pending spaces', async () => {
        const raw = [{ status: 'pending', mainImage: '/m.jpg', gallery: [] }];
        (SpaceModel.find as any) = async () => raw;

        const res = await service.getPendingSpaces();
        const expected = raw.map((s: any) => (service as any).transformSpace(s));
        assert.deepStrictEqual(res, expected);

        SpaceModel.find = originalFind;
    });

    await t.test('throws on error', async () => {
        (SpaceModel.find as any) = async () => { throw new Error('fail'); };

        await assert.rejects(
            async () => await service.getPendingSpaces(),
            { message: "Greška pri dohvatanju zahteva za prostore: fail" }
        );

        SpaceModel.find = originalFind;
    });
});


test('SpaceService - canUserComment', async (t) => {
    const service = new SpaceService();

    await t.test('returns false when no confirmed reservations', async () => {
        (ReservationModel.countDocuments as any) = async () => 0;

        const res = await service.canUserComment('m','s');
        assert.strictEqual(res, false);

        ReservationModel.countDocuments = originalReservationCount;
    });

    await t.test('returns true when reservations > reviews', async () => {
        (ReservationModel.countDocuments as any) = async () => 2;
        (ReviewModel.countDocuments as any) = async () => 1;

        const res = await service.canUserComment('m','s');
        assert.strictEqual(res, true);

        ReservationModel.countDocuments = originalReservationCount;
        ReviewModel.countDocuments = originalReviewCount;
    });

    await t.test('returns false when reviews >= reservations', async () => {
        (ReservationModel.countDocuments as any) = async () => 1;
        (ReviewModel.countDocuments as any) = async () => 1;

        const res = await service.canUserComment('m','s');
        assert.strictEqual(res, false);

        ReservationModel.countDocuments = originalReservationCount;
        ReviewModel.countDocuments = originalReviewCount;
    });
});


test('SpaceService - isUserBannedFromSpace', async (t) => {
    const service = new SpaceService();

    await t.test('throws if space not found', async () => {
        (SpaceModel.findById as any) = async () => null;

        await assert.rejects(
            async () => await service.isUserBannedFromSpace('m','s'),
            { message: "Prostor nije pronađen." }
        );

        SpaceModel.findById = originalFindById;
    });

    await t.test('returns true when violations >= maxViolations', async () => {
        (SpaceModel.findById as any) = async () => ({ maxViolations: 2 });
        (ReservationModel.countDocuments as any) = async () => 3;

        const res = await service.isUserBannedFromSpace('m','s');
        assert.strictEqual(res, true);

        SpaceModel.findById = originalFindById;
        ReservationModel.countDocuments = originalReservationCount;
    });

    await t.test('returns false when violations < maxViolations', async () => {
        (SpaceModel.findById as any) = async () => ({ maxViolations: 5 });
        (ReservationModel.countDocuments as any) = async () => 1;

        const res = await service.isUserBannedFromSpace('m','s');
        assert.strictEqual(res, false);

        SpaceModel.findById = originalFindById;
        ReservationModel.countDocuments = originalReservationCount;
    });
});


test('SpaceService - getSpaceElements', async (t) => {
    const service = new SpaceService();

    await t.test('simply forwards to model', async () => {
        (SpaceElementModel.find as any) = async (q: any) => {
            assert.deepStrictEqual(q, { spaceId: 's1' });
            return [{ type: 'test' }];
        };

        const res = await service.getSpaceElements('s1');
        assert.deepStrictEqual(res, [{ type: 'test' }]);
        
        SpaceElementModel.find = originalSpaceElementFind;
    });
});


test('SpaceService - canUserReact', async (t) => {
    const service = new SpaceService();

    await t.test('returns false when no confirmed reservations', async () => {
        (ReservationModel.countDocuments as any) = async () => 0;

        const res = await service.canUserReact('m', 's');
        assert.strictEqual(res, false);

        ReservationModel.countDocuments = originalReservationCount;
    });

    await t.test('returns true when reservations > reactions', async () => {
        (ReservationModel.countDocuments as any) = async () => 3;
        (ReactionModel.countDocuments as any) = async () => 1;

        const res = await service.canUserReact('m', 's');
        assert.strictEqual(res, true);

        ReservationModel.countDocuments = originalReservationCount;
        ReactionModel.countDocuments = originalReactionCount;
    });

    await t.test('returns false when reactions >= reservations', async () => {
        (ReservationModel.countDocuments as any) = async () => 2;
        (ReactionModel.countDocuments as any) = async () => 2;

        const res = await service.canUserReact('m', 's');
        assert.strictEqual(res, false);

        ReservationModel.countDocuments = originalReservationCount;
        ReactionModel.countDocuments = originalReactionCount;
    });
});
