import { ReservationModel } from "../schemas/reservation.schema";
import PDFDocument from 'pdfkit';
import { SpaceModel } from "../schemas/space.schema";

export class ReportsService {

    async generateMonthlyPdf(month: number, year: number): Promise<Buffer> {
        const start = new Date(year, month - 1, 1);
        const end = new Date(year, month, 1);

        const spaces = await SpaceModel.find({ status: 'active' }).select('name');
        const data: Array<{ name: string; percent: number }> = [];

        for (const s of spaces) {
            const total = await ReservationModel.countDocuments({
                spaceId: s._id,
                startTime: { $gte: start, $lt: end }
            });
            
            const percent = total > 0 ? Math.min(100, total * 5) : 0;
            data.push({ name: (s as any).name, percent });
        }

        const doc = new PDFDocument();
        const buffers: Buffer[] = [];

        doc.on('data', (chunk: Buffer) => buffers.push(chunk));
        doc.on('end', () => {
            // nothing, buffer will be returned once promise resolves
        });

        doc.fontSize(18).text(`Mesečni izveštaj za ${month}/${year}`, { align: 'center' });
        doc.moveDown();

        data.forEach(item => {
            doc.fontSize(12).text(`${item.name}: ${item.percent}% popunjenosti`);
        });

        doc.end();

        return new Promise((resolve, reject) => {
            doc.on('end', () => {
                const pdf = Buffer.concat(buffers);
                resolve(pdf);
            });
            doc.on('error', (err: Error) => reject(err));
        });
    }
}
