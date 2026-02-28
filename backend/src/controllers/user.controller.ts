import { Request, Response } from 'express';
import { UserService } from '../services/user.service';

const userService = new UserService();

export class UserController {

    async register(req: Request, res: Response) {
        try {
            const result = await userService.register(req.body);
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
}