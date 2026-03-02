import { Request, Response } from 'express';
import { StatsService } from '../services/stats.service';

const statsService = new StatsService();

export class StatsController {

    async getPopularity(req: Request, res: Response) {
        try {
            const data = await statsService.getPopularity();
            res.status(200).json(data);
        }
        catch (error: any) {
            res.status(500).json({ message: error.message });
        }
    }

    async getRevenue(req: Request, res: Response) {
        try {
            const data = await statsService.getRevenue();
            res.status(200).json(data);
        }
        catch (error: any) {
            res.status(500).json({ message: error.message });
        }
    }
}
