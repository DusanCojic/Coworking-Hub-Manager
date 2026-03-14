import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { UserModel } from '../schemas/user.schema';
import { UserRole } from '../models/user.model';

const JWT_SECRET = 'MnogoTajniKljucZaJWT';

export class UserService {

    private hashPassword(password: string): string {
        return crypto.createHash('sha256').update(password).digest('hex');
    }

    async register(userData: any) {
        const requiredFields = ['username', 'password', 'firstName', 'lastName', 'phone', 'email', 'role'];

        for (const field of requiredFields) {
            if (!userData[field] || userData[field].toString().trim() === '') {
                throw new Error(`Polje '${field}' je obavezno.`);
            }
        }

        if (userData.role === UserRole.MANAGER) {
            const managerRequired = ['companyName', 'companyAddress', 'companyId', 'pib'];
            for (const field of managerRequired) {
                if (!userData[field] || userData[field].toString().trim() === '') {
                    throw new Error(`Menadžer mora uneti polje: ${field}.`);
                }
            }

            if (userData.companyId.length !== 8)
                throw new Error("Matični broj mora imati 8 cifara.");
            
            if (userData.pib.length !== 9 || userData.pib.startsWith('0'))
                throw new Error("PIB mora imati 9 cifara i ne sme početi nulom.");

            const managerCount = await UserModel.countDocuments({ 
                companyId: userData.companyId, 
                role: UserRole.MANAGER 
            });
            
            if (managerCount >= 2)
                throw new Error("Maksimalan broj menadžera za ovu firmu je popunjen.");
        }

        const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/;
        if (!passwordRegex.test(userData.password))
            throw new Error("Lozinka nije u dobrom formatu.");

        const existingUser = await UserModel.findOne({
            $or: [{ username: userData.username }, { email: userData.email }]
        });
        
        if (existingUser)
            throw new Error("Korisničko ime ili email već postoje.");

        const newUser = new UserModel({
            ...userData,
            profilePicture: userData.profilePicture || '/uploads/profile_images/default.png',
            password: this.hashPassword(userData.password),
            status: 'pending'
        });

        await newUser.save();
        return { message: "Zahtev za registraciju je poslat administratoru." };
    }

   async login(username: string, password: string) {
        const user = await UserModel.findOne({ username });
        
        if (!user) 
            throw new Error("Korisnik ne postoji.");

        if (user.role === 'admin')
            throw new Error("Administrator mora da koristi admin prijavu.");

        if (user.status !== 'active')
            throw new Error("Nalog još uvek nije odobren od strane administratora.");

        if (user.password !== this.hashPassword(password))
            throw new Error("Pogrešna lozinka.");

        const token = jwt.sign(
            { userId: user._id, username: user.username, role: user.role },
            JWT_SECRET,
            { expiresIn: '1h' }
        );

        return {
            token,
            user: { id: user._id, username: user.username, firstName: user.firstName, lastName: user.lastName, role: user.role}
        };
    }

    async adminLogin(username: string, password: string) {
        const user = await UserModel.findOne({ username });

        if (!user) 
            throw new Error("Administrator ne postoji.");

        if (user.role !== 'admin')
            throw new Error("Pristup zabranjen. Ovo nije administratorski nalog.");

        if (user.password !== this.hashPassword(password))
            throw new Error("Pogrešna lozinka.");

        const token = jwt.sign(
            { userId: user._id, username: user.username, role: user.role },
            JWT_SECRET,
            { expiresIn: '4h' }
        );

        return {
            token,
            user: { id: user._id, username: user.username, firstName: user.firstName, lastName: user.lastName, role: user.role }
        };
    }

    async requestPasswordReset(identifier: string) {
        const user = await UserModel.findOne({
            $or: [{ username: identifier }, { email: identifier }]
        });

        if (!user)
            throw new Error("Korisnik sa tim podacima nije pronađen.");

        const resetToken = jwt.sign(
            { userId: user._id, purpose: 'password_reset' },
            JWT_SECRET,
            { expiresIn: '30m' }
        );

        return {
            message: "Link za resetovanje lozinke je generisan.",
            resetToken: resetToken
        };
    }

    async resetPassword(token: string, newPassword: string) {
        let decoded: any;

        try {
            decoded = jwt.verify(token, JWT_SECRET);
        } 
        catch (error) {
            throw new Error("Link za resetovanje je nevalidan ili je istekao.");
        }

        if (decoded.purpose !== 'password_reset')
            throw new Error("Nevalidna svrha tokena.");

        const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/;
        if (!passwordRegex.test(newPassword))
            throw new Error("Nova lozinka nije u dobrom formatu.");

        const hashedPw = this.hashPassword(newPassword);
        const user = await UserModel.findByIdAndUpdate(decoded.userId, { password: hashedPw });
        
        if (!user) throw new Error("Korisnik više ne postoji.");

        return { message: "Lozinka je uspešno promenjena." };
    }

    async getUserProfile(userId: string) {
        const user = await UserModel.findById(userId).select('-password');
        if (!user)
            throw new Error("Korisnik nije pronađen.");
        
        return user;
    }

    async updateProfile(userId: string, updateData: any) {
        const forbiddenFields = ['username', 'role', 'password', 'status', 'companyId'];
        
        forbiddenFields.forEach(field => delete updateData[field]);

        const updatedUser = await UserModel.findByIdAndUpdate(
            userId,
            { $set: updateData },
            { new: true, runValidators: true }
        ).select('-password');

        if (!updatedUser)
            throw new Error("Korisnik nije pronađen.");

        return updatedUser;
    }
}