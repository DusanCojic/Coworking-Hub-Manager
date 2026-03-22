import { ReservationModel } from "../schemas/reservation.schema";
import PDFDocument from 'pdfkit';
import { SpaceModel } from "../schemas/space.schema";
import { SpaceElementModel } from "../schemas/space-element.schema";
import fs from 'node:fs';
import path from 'node:path';

export class ReportsService {

    private resolvePdfFontPath(): string | null {
        const candidates = [
            path.resolve(process.cwd(), 'assets', 'fonts', 'NotoSans-Regular.ttf'),
            path.resolve(process.cwd(), 'assets', 'fonts', 'DejaVuSans.ttf'),
            path.resolve(process.cwd(), 'assets', 'fonts', 'Roboto-Regular.ttf'),
            'C:\\Windows\\Fonts\\arial.ttf',
            'C:\\Windows\\Fonts\\calibri.ttf',
            '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'
        ];

        for (const candidate of candidates) {
            if (fs.existsSync(candidate)) {
                return candidate;
            }
        }

        return null;
    }

    async generateMonthlyPdf(month: number, year: number): Promise<Buffer> {
        const start = new Date(year, month - 1, 1);
        const end = new Date(year, month, 1);
        const monthDurationHours = (end.getTime() - start.getTime()) / 3600000;

        const spaces = await SpaceModel.find({ status: 'active' }).select('name');
        const data: Array<{ name: string; percent: number }> = [];

        for (const s of spaces) {
            const elements = await SpaceElementModel.find({ spaceId: s._id }).select('_id type capacity');

            const effectiveUnitsByElementId = new Map<string, number>();
            let totalAvailableUnits = 0;

            for (const element of elements as any[]) {
                const effectiveUnits = element.type === 'open_space'
                    ? Math.max(0, Number(element.capacity) || 0)
                    : 1;

                effectiveUnitsByElementId.set(String(element._id), effectiveUnits);
                totalAvailableUnits += effectiveUnits;
            }

            const totalCapacityHours = totalAvailableUnits * monthDurationHours;

            if (totalCapacityHours <= 0) {
                data.push({ name: (s as any).name, percent: 0 });
                continue;
            }

            const reservations = await ReservationModel.find({
                spaceId: s._id,
                status: { $ne: 'canceled' },
                startTime: { $lt: end },
                endTime: { $gt: start }
            });

            let usedCapacityHours = 0;

            for (const reservation of reservations as any[]) {
                const reservationStart = new Date(reservation.startTime);
                const reservationEnd = new Date(reservation.endTime);

                if (Number.isNaN(reservationStart.getTime()) || Number.isNaN(reservationEnd.getTime())) {
                    continue;
                }

                const overlapStart = reservationStart > start ? reservationStart : start;
                const overlapEnd = reservationEnd < end ? reservationEnd : end;
                const overlapMs = overlapEnd.getTime() - overlapStart.getTime();

                if (overlapMs <= 0) {
                    continue;
                }

                const durationHours = overlapMs / 3600000;
                const effectiveUnits = effectiveUnitsByElementId.get(String(reservation.elementId)) || 0;

                usedCapacityHours += durationHours * effectiveUnits;
            }

            const percent = Math.min(100, Math.round((usedCapacityHours / totalCapacityHours) * 10000) / 100);
            data.push({ name: (s as any).name, percent });
        }

        const doc = new PDFDocument();
        const buffers: Buffer[] = [];
        const fontPath = this.resolvePdfFontPath();

        doc.on('data', (chunk: Buffer) => buffers.push(chunk));
        doc.on('end', () => {
            // nothing, buffer will be returned once promise resolves
        });

        if (fontPath) {
            doc.font(fontPath);
        }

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
