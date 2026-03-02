import { Request, Response } from 'express';
import { AdminService } from '../services/admin.service';

const adminService = new AdminService();

export class AdminController {

    async getRegistrations(req: Request, res: Response) {
        try {
            const regs = await adminService.getRegistrations();
            res.status(200).json(regs);
        }
        catch (error: any) {
            res.status(500).json({ message: error.message });
        }
    }

    async approveRegistration(req: Request, res: Response) {
        try {
            const id = req.params.id as string;
            const result = await adminService.approveRegistration(id);
            res.status(200).json(result);
        }
        catch (error: any) {
            res.status(404).json({ message: error.message });
        }
    }

    async rejectRegistration(req: Request, res: Response) {
        try {
            const id = req.params.id as string;
            const result = await adminService.rejectRegistration(id);
            res.status(200).json(result);
        }
        catch (error: any) {
            res.status(404).json({ message: error.message });
        }
    }

    async getUsers(req: Request, res: Response) {
        try {
            const users = await adminService.getUsers();
            res.status(200).json(users);
        }
        catch (error: any) {
            res.status(500).json({ message: error.message });
        }
    }

    async updateUser(req: Request, res: Response) {
        try {
            const id = req.params.id as string;
            const updateData = req.body;
            const updated = await adminService.updateUser(id, updateData);
            res.status(200).json({ message: "Korisnik je ažuriran.", user: updated });
        }
        catch (error: any) {
            res.status(400).json({ message: error.message });
        }
    }

    async deleteUser(req: Request, res: Response) {
        try {
            const id = req.params.id as string;
            const result = await adminService.deleteUser(id);
            res.status(200).json(result);
        }
        catch (error: any) {
            res.status(404).json({ message: error.message });
        }
    }

    async getPendingSpaces(req: Request, res: Response) {
        try {
            const spaces = await adminService.getPendingSpaces();
            res.status(200).json(spaces);
        }
        catch (error: any) {
            res.status(500).json({ message: error.message });
        }
    }

    async approveSpace(req: Request, res: Response) {
        try {
            const id = req.params.id as string;
            const result = await adminService.approveSpace(id);
            res.status(200).json(result);
        }
        catch (error: any) {
            res.status(404).json({ message: error.message });
        }
    }
}
