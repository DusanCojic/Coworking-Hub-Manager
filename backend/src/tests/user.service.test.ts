import test from 'node:test';
import assert from 'node:assert';
import crypto from 'crypto';
import { UserService } from '../services/user.service';
import { UserModel } from '../schemas/user.schema';

const originalFindOne = UserModel.findOne;
const originalFindByIdAndUpdate = UserModel.findByIdAndUpdate;

test('UserService - Registration', async (t) => {
    const service = new UserService();

    await t.test('should throw error if password format is invalid', async () => {
        // supply all required fields so password validation is reached
        const userData = { 
            username: 'user1',
            email: 'user1@example.com',
            password: '123',
            firstName: 'Test',
            lastName: 'User',
            phone: '000000000',
            role: 'member'
        };
        await assert.rejects(
            async () => await service.register(userData),
            { message: "Lozinka nije u dobrom formatu." }
        );
    });

    await t.test('should throw error if user already exists', async () => {
        (UserModel.findOne as any) = async () => ({ username: 'john_doe' });

        const userData = { 
            username: 'john_doe', 
            email: 'john@example.com', 
            password: 'Password123!',
            firstName: 'John',
            lastName: 'Doe',
            phone: '123456789',
            role: 'member'
        };

        await assert.rejects(
            async () => await service.register(userData),
            { message: "Korisničko ime ili email već postoje." }
        );

        UserModel.findOne = originalFindOne;
    });

    await t.test('should propagate profilePicture when provided', async () => {
        (UserModel.findOne as any) = async () => null;
        let captured: any = null;
        (UserModel.prototype.save as any) = async function(this: any) { captured = this; return this; };

        const payload = {
            username: 'jane',
            email: 'jane@example.com',
            password: 'Password123!',
            firstName: 'Jane',
            lastName: 'Doe',
            phone: '987654321',
            role: 'member',
            profilePicture: '/uploads/profile_images/abcd.jpg'
        };

        const result = await service.register(payload);
        assert.strictEqual(captured.profilePicture, '/uploads/profile_images/abcd.jpg');
        assert.strictEqual(result.message, "Zahtev za registraciju je poslat administratoru.");

        UserModel.findOne = originalFindOne;
    });
});

test('UserService - Login', async (t) => {
    const service = new UserService();
    const plainPassword = 'Password123!';
    const hashedPassword = crypto.createHash('sha256').update(plainPassword).digest('hex');

    await t.test('should block admin on standard login', async () => {
        (UserModel.findOne as any) = async () => ({
            username: 'admin_user',
            role: 'admin',
            status: 'active',
            password: hashedPassword
        });

        await assert.rejects(
            async () => await service.login('admin_user', plainPassword),
            { message: "Administrator mora da koristi admin prijavu." }
        );

        UserModel.findOne = originalFindOne;
    });

    await t.test('should throw error if account is not active', async () => {
        (UserModel.findOne as any) = async () => ({ 
            username: 'john_doe', 
            status: 'pending' 
        });

        await assert.rejects(
            async () => await service.login('john_doe', plainPassword),
            { message: "Nalog još uvek nije odobren od strane administratora." }
        );
        UserModel.findOne = originalFindOne;
    });

    await t.test('should throw error for incorrect password', async () => {
        (UserModel.findOne as any) = async () => ({ 
            username: 'john_doe', 
            status: 'active',
            password: 'wrong_hashed_password' 
        });

        await assert.rejects(
            async () => await service.login('john_doe', plainPassword),
            { message: "Pogrešna lozinka." }
        );
        UserModel.findOne = originalFindOne;
    });

    await t.test('should return token and user data on successful login', async () => {
        const mockUser = {
            _id: 'user123',
            username: 'john_doe',
            firstName: 'John',
            lastName: 'Doe',
            role: 'user',
            status: 'active',
            password: hashedPassword
        };

        (UserModel.findOne as any) = async () => mockUser;

        const result = await service.login('john_doe', plainPassword);
        
        assert.ok(result.token);
        assert.strictEqual(result.user.username, 'john_doe');
        assert.strictEqual(typeof result.token, 'string');
        
        UserModel.findOne = originalFindOne;
    });
});

test('UserService - Profile Update', async (t) => {
    const service = new UserService();

    await t.test('updateProfile should strip forbidden fields', async () => {
        let capturedUpdateData: any = {};

        (UserModel.findByIdAndUpdate as any) = (id: any, update: any) => {
            capturedUpdateData = update.$set;
            return {
                select: () => ({ ...capturedUpdateData, _id: id })
            };
        };

        const updatePayload = { 
            firstName: 'Mark', 
            role: 'admin',
            status: 'active',
            password: 'newPassword123',
            profilePicture: '/uploads/profile_images/new.jpg'
        };

        await service.updateProfile('user123', updatePayload);

        assert.strictEqual(capturedUpdateData.firstName, 'Mark');
        assert.strictEqual(capturedUpdateData.role, undefined);
        assert.strictEqual(capturedUpdateData.status, undefined);
        assert.strictEqual(capturedUpdateData.password, undefined);
        assert.strictEqual(capturedUpdateData.profilePicture, '/uploads/profile_images/new.jpg');

        UserModel.findByIdAndUpdate = originalFindByIdAndUpdate;
    });
});

test('UserService - Admin Login', async (t) => {
    const service = new UserService();
    
    await t.test('should throw error if user is not an admin', async () => {
        (UserModel.findOne as any) = async () => ({
            username: 'regular_user',
            role: 'user'
        });

        await assert.rejects(
            async () => await service.adminLogin('regular_user', 'AnyPass123!'),
            { message: "Pristup zabranjen. Ovo nije administratorski nalog." }
        );

        UserModel.findOne = originalFindOne;
    });
});

test('UserService - Fogot and Reset Password', async(t) => {
    const service = new UserService();
    const jwt = require('jsonwebtoken');

    await t.test('requestPasswordReset - should throw error if user not found', async () => {
        (UserModel.findOne as any) = async () => null;

        await assert.rejects(
            async () => await service.requestPasswordReset('nonexistent'),
            { message: "Korisnik sa tim podacima nije pronađen." }
        );
        
        UserModel.findOne = originalFindOne;
    });

    await t.test('requestPasswordReset - should return reset token for valid user', async () => {
        (UserModel.findOne as any) = async () => ({ _id: 'user123', username: 'stefan', email: 's@test.com' });

        const result = await service.requestPasswordReset('stefan');

        assert.strictEqual(result.message, "Link za resetovanje lozinke je generisan.");
        assert.ok(result.resetToken);
        UserModel.findOne = originalFindOne;
    });

    await t.test('resetPassword - should throw error if token is invalid', async () => {
        const originalVerify = jwt.verify;
        jwt.verify = () => { throw new Error("invalid"); };

        await assert.rejects(
            async () => await service.resetPassword('bad-token', 'NewPass123!'),
            { message: "Link za resetovanje je nevalidan ili je istekao." }
        );

        jwt.verify = originalVerify;
    });

    await t.test('resetPassword - should successfully update password', async () => {
        const originalVerify = jwt.verify;
        const newPassword = 'NewStrongPass123!';
        let capturedHashedPassword = '';

        jwt.verify = () => ({ userId: 'user123', purpose: 'password_reset' });

        (UserModel.findByIdAndUpdate as any) = async (id: string, data: any) => {
            capturedHashedPassword = data.password;
            return { _id: id };
        };

        const result = await service.resetPassword('valid-token', newPassword);

        assert.strictEqual(result.message, "Lozinka je uspešno promenjena.");
        assert.strictEqual(capturedHashedPassword.length, 64);
        assert.notStrictEqual(capturedHashedPassword, newPassword);

        jwt.verify = originalVerify;
        UserModel.findByIdAndUpdate = originalFindByIdAndUpdate;
    });
})