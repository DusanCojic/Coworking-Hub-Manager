import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { UserModel } from '../schemas/user.schema';
import { UserRole } from '../models/user';

const JWT_SECRET = 'MnogoTajniKljucZaJWT';

export class UserService {

    private hashPassword(password: string): string {
        return crypto.createHash('sha256').update(password).digest('hex');
    }

    async register(userData: any) {
       const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/;
        
        if (!passwordRegex.test(userData.password))
            throw new Error("Lozinka nije u dobrom formatu.");

        const existingUser = await UserModel.findOne({
            $or: [{ username: userData.username }, { email: userData.email }]
        });
        
        if (existingUser)
            throw new Error("Korisničko ime ili email već postoje.");

        if (userData.role === UserRole.MANAGER) {
            if (!userData.companyId || userData.companyId.length !== 8)
                throw new Error("Matični broj mora imati 8 cifara.");
            if (!userData.pib || userData.pib.length !== 9 || userData.pib.startsWith('0'))
                throw new Error("PIB mora imati 9 cifara i ne sme početi nulom.");

            const managerCount = await UserModel.countDocuments({ 
                companyId: userData.companyId, 
                role: UserRole.MANAGER 
            });
            
            if (managerCount >= 2)
                throw new Error("Maksimalan broj menadžera za ovu firmu je popunjen.");
        }

        const newUser = new UserModel({
            ...userData,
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

        if (user.status !== 'active')
            throw new Error("Nalog još uvek nije odobren od strane administratora.");

        if (user.password !== this.hashPassword(password))
            throw new Error("Pogrešna lozinka.");

        const token = jwt.sign(
            { 
                userId: user._id, 
                username: user.username, 
                role: user.role 
            },
            JWT_SECRET,
            { expiresIn: '1h' }
        );

        return {
            token,
            user: {
                username: user.username,
                firstName: user.firstName,
                lastName: user.lastName,
                role: user.role
            }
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
            { 
                userId: user._id, 
                username: user.username, 
                role: user.role },
            JWT_SECRET,
            { 
                expiresIn: '4h' 
            }
        );

        return {
            token,
            user: { 
                username: user.username,
                firstName: user.firstName,
                lastName: user.lastName, 
                role: user.role }
        };
    }
}