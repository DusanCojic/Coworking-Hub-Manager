import { SpaceModel } from "../schemas/space.schema";
import { ReservationModel } from "../schemas/reservation.schema";

export class StatsService {

    async getPopularity() {
        const spaces = await SpaceModel.find({ status: 'active' }).select('name likes');
        const results = [] as any[];

        for (const s of spaces) {
            const count = await ReservationModel.countDocuments({ spaceId: s._id });
            results.push({
                spaceId: s._id,
                name: (s as any).name,
                reservations: count,
                likes: (s as any).likes || 0
            });
        }

        return results;
    }

    async getRevenue() {
        const spaces = await SpaceModel.find({ status: 'active' }).select('name');
        const results = [] as any[];

        for (const s of spaces) {
            const count = await ReservationModel.countDocuments({
                spaceId: s._id,
                status: 'confirmed'
            });
            
            results.push({
                spaceId: s._id,
                name: (s as any).name,
                revenue: count * 50
            });
        }

        return results;
    }
}
