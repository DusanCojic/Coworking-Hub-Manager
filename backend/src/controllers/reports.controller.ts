import { Request, Response } from 'express';
import { ReportsService } from '../services/reports.service';

const reportsService = new ReportsService();

export class ReportsController {

    async monthlyPdf(req: any, res: Response) {
        try {
            const month = parseInt(req.query.month as string);
            const year = parseInt(req.query.year as string);

            if (isNaN(month) || isNaN(year)) {
                return res.status(400).json({ message: "Parametri month i year su obavezni i moraju biti brojevi." });
            }

            const pdfBuffer = await reportsService.generateMonthlyPdf(month, year);
            res.setHeader('Content-Type', 'application/pdf');
            res.setHeader('Content-Disposition', `attachment; filename=report_${month}_${year}.pdf`);
            res.send(pdfBuffer);
        }
        catch (error: any) {
            res.status(500).json({ message: error.message });
        }
    }
}
