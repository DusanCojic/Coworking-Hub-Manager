import { Request, Response } from 'express';
import { UserService } from '../services/user.service';

const userService = new UserService();

export class UserController {

    async register(req: Request, res: Response) {
        try {
            // build a URL relative to static '/uploads' route so the frontend can easily access it
            const userData = {
                ...req.body,
                // store under schema field profilePicture
                profilePicture: req.file ? `/uploads/profile_images/${req.file.filename}` : null
            };

            const result = await userService.register(userData);
            res.status(201).json(result);
        } 
        catch (error: any) {
            res.status(400).json({ message: error.message });
        }
    }

    async login(req: Request, res: Response) {
        try {
            const { username, password } = req.body;
            
            if (!username || !password) {
                return res.status(400).json({ message: "Korisničko ime i lozinka su obavezni." });
            }

            const result = await userService.login(username, password);
            res.status(200).json(result);
        } 
        catch (error: any) {
            res.status(401).json({ message: error.message });
        }
    }

    async adminLogin(req: Request, res: Response) {
        try {
            const { username, password } = req.body;
            const result = await userService.adminLogin(username, password);
            res.status(200).json(result);
        } 
        catch (error: any) {
            res.status(401).json({ message: error.message });
        }
    }

    async forgotPassword(req: Request, res: Response) {
        try {
            const { identifier } = req.body;
            const result = await userService.requestPasswordReset(identifier);
            res.status(200).json(result);
        } 
        catch (error: any) {
            res.status(404).json({ message: error.message });
        }
    }

    async resetPassword(req: Request, res: Response) {
        try {
            const { token, newPassword } = req.body;
            const result = await userService.resetPassword(token, newPassword);
            res.status(200).json(result);
        } 
        catch (error: any) {
            res.status(400).json({ message: error.message });
        }
    }

    async getProfile(req: any, res: Response) {
        try {
            const userId = req.user.userId;
            const profile = await userService.getUserProfile(userId);
            res.status(200).json(profile);
        } 
        catch (error: any) {
            res.status(404).json({ message: error.message });
        }
    }

    async update(req: any, res: Response) {
        try {
            const userId = req.user.userId;
            const updateData: any = { ...req.body };
            if (req.file) {
                updateData.profilePicture = `/uploads/profile_images/${req.file.filename}`;
            }
            const result = await userService.updateProfile(userId, updateData);
            res.status(200).json({
                message: "Profil je uspešno ažuriran.",
                user: result
            });
        }
        catch (error: any) {
            res.status(400).json({ message: error.message });
        }
    }
}