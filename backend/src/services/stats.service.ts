import { SpaceModel } from "../schemas/space.schema";
import { ReservationModel } from "../schemas/reservation.schema";

export class StatsService {

    async getPopularity() {
        const spaces = await SpaceModel.find({ status: 'active' }).select('name likes dislikes');
        const results = [] as any[];

        for (const s of spaces) {
            const count = await ReservationModel.countDocuments({ spaceId: s._id });
            results.push({
                spaceId: s._id,
                name: (s as any).name,
                reservations: count,
                likes: (s as any).likes || 0,
                dislikes: (s as any).dislikes || 0
            });
        }

        return results;
    }

    async getRevenue() {
        const spaces = await SpaceModel.find({ status: 'active' }).select('name pricePerHour');
        const results = [] as any[];

        for (const s of spaces) {
            const reservations = await ReservationModel.find({
                spaceId: s._id,
                status: 'confirmed'
            });

            let totalRevenue = 0;

            for (const res of reservations) {
                const diffMs = res.endTime.getTime() - res.startTime.getTime();
                const durationHours = diffMs / 3600000;
                
                totalRevenue += durationHours * (s as any).pricePerHour;
            }
            
            results.push({
                spaceId: s._id,
                name: (s as any).name,
                revenue: totalRevenue
            });
        }

        return results;
    }
}
