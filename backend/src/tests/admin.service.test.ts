import test from 'node:test';
import assert from 'node:assert';

import { AdminService } from '../services/admin.service';
import { UserModel } from '../schemas/user.schema';

const originalFind = UserModel.find;
const originalFindByIdAndUpdate = UserModel.findByIdAndUpdate;
const originalFindOneAndDelete = UserModel.findOneAndDelete;
const originalFindByIdAndDelete = UserModel.findByIdAndDelete;


test('AdminService - getRegistrations', async (t) => {
    const service = new AdminService();
    await t.test('returns pending users', async () => {
        (UserModel.find as any) = (query: any) => {
            assert.deepStrictEqual(query, { status: 'pending' });
            return { select: (_: any) => ['u1'] };
        };

        const res = await service.getRegistrations();
        assert.deepStrictEqual(res, ['u1']);
        UserModel.find = originalFind;
    });

    await t.test('propagates errors', async () => {
        (UserModel.find as any) = () => { throw new Error('fail'); };
        await assert.rejects(async () => await service.getRegistrations(), { message: 'fail' });
        UserModel.find = originalFind;
    });
});


test('AdminService - approveRegistration', async (t) => {
    const service = new AdminService();

    await t.test('throws when user not found', async () => {
        (UserModel.findByIdAndUpdate as any) = async () => null;
        await assert.rejects(
            async () => await service.approveRegistration('x'),
            { message: "Registracija nije pronađena." }
        );
        UserModel.findByIdAndUpdate = originalFindByIdAndUpdate;
    });

    await t.test('returns success message otherwise', async () => {
        (UserModel.findByIdAndUpdate as any) = async () => ({ status: 'active' });
        const res = await service.approveRegistration('x');
        assert.strictEqual(res.message, "Korisnik je odobren.");
        UserModel.findByIdAndUpdate = originalFindByIdAndUpdate;
    });
});


test('AdminService - rejectRegistration', async (t) => {
    const service = new AdminService();

    await t.test('throws when not found or already processed', async () => {
        (UserModel.findOneAndDelete as any) = async () => null;
        await assert.rejects(
            async () => await service.rejectRegistration('x'),
            { message: "Registracija nije pronađena ili je već obrađena." }
        );
        UserModel.findOneAndDelete = originalFindOneAndDelete;
    });

    await t.test('returns message on success', async () => {
        (UserModel.findOneAndDelete as any) = async () => ({ _id: 'y' });
        const res = await service.rejectRegistration('y');
        assert.strictEqual(res.message, "Registracija je odbijena.");
        UserModel.findOneAndDelete = originalFindOneAndDelete;
    });
});


test('AdminService - getUsers', async (t) => {
    const service = new AdminService();

    await t.test('returns all users without password field', async () => {
        (UserModel.find as any) = () => ({ select: () => ['u'] });
        const res = await service.getUsers();
        assert.deepStrictEqual(res, ['u']);
        UserModel.find = originalFind;
    });

    await t.test('propagates error', async () => {
        (UserModel.find as any) = () => { throw new Error('boom'); };
        await assert.rejects(async () => await service.getUsers(), { message: 'boom' });
        UserModel.find = originalFind;
    });
});


test('AdminService - updateUser', async (t) => {
    const service = new AdminService();

    await t.test('strips password from updateData and returns updated user', async () => {
        let captured: any = null;
        (UserModel.findByIdAndUpdate as any) = (id: any, data: any, opts: any) => {
            captured = data.$set;
            return {
                select: (_: any) => ({ ...captured, _id: id })
            };
        };

        const updateData: any = { firstName: 'A', password: 'secret', role: 'admin' };
        const out = await service.updateUser('u1', updateData);
        assert.strictEqual(captured.firstName, 'A');
        assert.strictEqual(captured.password, undefined);
        assert.strictEqual(out._id, 'u1');

        UserModel.findByIdAndUpdate = originalFindByIdAndUpdate;
    });

    await t.test('updates profilePicture when provided by admin', async () => {
        let captured: any = null;
        (UserModel.findByIdAndUpdate as any) = (id: any, data: any) => {
            captured = data.$set;
            return {
                select: (_: any) => ({ ...captured, _id: id })
            };
        };

        const out = await service.updateUser('u2', { profilePicture: '/uploads/profile_images/new.png' });
        assert.strictEqual(captured.profilePicture, '/uploads/profile_images/new.png');
        assert.strictEqual(out._id, 'u2');

        UserModel.findByIdAndUpdate = originalFindByIdAndUpdate;
    });

    await t.test('throws if user not found', async () => {
        (UserModel.findByIdAndUpdate as any) = () => ({ select: () => null });
        await assert.rejects(async () => await service.updateUser('blah', {}), { message: "Korisnik nije pronađen." });
        UserModel.findByIdAndUpdate = originalFindByIdAndUpdate;
    });
});


test('AdminService - deleteUser', async (t) => {
    const service = new AdminService();

    await t.test('throws when user not found', async () => {
        (UserModel.findByIdAndDelete as any) = async () => null;
        await assert.rejects(async () => await service.deleteUser('x'), { message: "Korisnik nije pronađen." });
        UserModel.findByIdAndDelete = originalFindByIdAndDelete;
    });

    await t.test('returns message when deleted', async () => {
        (UserModel.findByIdAndDelete as any) = async () => ({ _id: 'x' });
        const res = await service.deleteUser('x');
        assert.strictEqual(res.message, "Korisnik je obrisan.");
        UserModel.findByIdAndDelete = originalFindByIdAndDelete;
    });
});


test('AdminService - pending/approve space delegations', async (t) => {
    const service = new AdminService();
    service['spaceService'] = {
        getPendingSpaces: async () => ['p1'],
        approveSpace: async (id: string) => ({ message: 'ok ' + id })
    } as any;

    await t.test('getPendingSpaces forwards call', async () => {
        const r = await service.getPendingSpaces();
        assert.deepStrictEqual(r, ['p1']);
    });

    await t.test('approveSpace forwards call and returns result', async () => {
        const r = await service.approveSpace('abc');
        assert.deepStrictEqual(r, { message: 'ok abc' });
    });

    await t.test('propagates error from underlying service', async () => {
        service['spaceService'] = {
            getPendingSpaces: async () => { throw new Error('err'); }
        } as any;
        await assert.rejects(async () => await service.getPendingSpaces(), { message: 'err' });
    });
});
