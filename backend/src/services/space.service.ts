import { ReservationModel } from "../schemas/reservation.schema";
import { ReviewModel } from "../schemas/review.schema";
import { SpaceElementModel } from "../schemas/space-element.schema";
import { SpaceModel } from "../schemas/space.schema";

export class SpaceService {

    async getCountAndTop5() {
        try {
            const totalSpaces = await SpaceModel.countDocuments({ status: 'active' });

            const topSpaces = await SpaceModel.find({ status: 'active' })
                .sort({ likes: -1 })
                .limit(5);

            return {
                totalSpaces,
                topSpaces
            };
        } 
        catch (error: any) {
            throw new Error("Greška pri dobavljanju podataka za početnu stranu: " + error.message);
        }
    }

    async getActiveCities() {
        try {
            const cities = await SpaceModel.distinct('city', { status: 'active' });
            return cities.sort((a, b) => a.localeCompare(b));
        } 
        catch (error: any) {
            throw new Error("Greska prilikom dohvatanja liste gradova: " + error.message);
        }
    }

    async searchSpaces(filters: any, userRole?: string) {
        let query: any = { status: 'active' };

        if (filters.name)
            query.name = { $regex: filters.name, $options: 'i' };

        if (filters.cities && filters.cities.length > 0)
            query.city = { $in: filters.cities };

        let spaces = await SpaceModel.find(query);

        if (userRole === 'member' && (filters.type)) {
            const spaceIds = spaces.map(s => s._id);
            
            let elementQuery: any = { 
                spaceId: { $in: spaceIds },
                type: filters.type 
            };

            if (filters.type === 'office' && filters.capacity)
                elementQuery.capacity = { $gte: filters.capacity };

            const matchingElements = await SpaceElementModel.find(elementQuery);
            const validSpaceIds = matchingElements.map(e => e.spaceId.toString());
            
            spaces = spaces.filter(s => validSpaceIds.includes(s._id!.toString()));
        }

        return spaces;
    }

    async getSpaceDetails(spaceId: string) {
        const space = await SpaceModel.findById(spaceId);
        if (!space) throw new Error("Prostor nije pronađen.");

        const lastComments = await ReviewModel.find({ spaceId: space._id })
            .sort({ createdAt: -1 })
            .limit(10);

        return {
            space,
            lastComments
        };
    }

    async createSpace(managerId: string, companyName: string, spaceData: any) {
        if (!spaceData.mainImage) {
            throw new Error("Glavna slika prostora je obavezna.");
        }

        const hasOpenSpace = spaceData.elements.some((e: any) => e.type === 'open_space' && e.capacity >= 5);
        if (!hasOpenSpace)
            throw new Error("Prostor mora imati bar jedan otvoreni prostor sa najmanje 5 stolova.");

        const newSpace = new SpaceModel({
            ...spaceData,
            managerId,
            companyName,
            status: 'pending',
            likes: 0,
            dislikes: 0
        });

        const savedSpace = await newSpace.save();

        if (spaceData.elements && spaceData.elements.length > 0) {
            const elements = spaceData.elements.map((e: any) => ({
                ...e,
                spaceId: savedSpace._id
            }));
            await SpaceElementModel.insertMany(elements);
        }

        return { message: "Prostor je kreiran i poslat na odobrenje." };
    }

    async approveSpace(spaceId: string) {
        const updatedSpace = await SpaceModel.findByIdAndUpdate(
            spaceId,
            { status: 'active' },
            { new: true }
        );

        if (!updatedSpace) 
            throw new Error("Prostor nije pronađen.");

        return { message: "Prostor je uspešno odobren i sada je vidljiv." };
    }

    async importSpaceFromJson(managerId: string, companyName: string, jsonData: any) {
        try {
            const hasOpenSpace = jsonData.elements.some((e: any) => e.type === 'open_space' && e.capacity >= 5);
            if (!hasOpenSpace)
                throw new Error("Import neuspešan: Prostor mora imati bar jedan otvoreni prostor sa najmanje 5 stolova.");

            const newSpace = new SpaceModel({
                ...jsonData,
                managerId,
                companyName,
                status: 'pending',
                likes: 0,
                dislikes: 0
            });

            const savedSpace = await newSpace.save();

            if (jsonData.elements && jsonData.elements.length > 0) {
                const elements = jsonData.elements.map((e: any) => ({
                    ...e,
                    spaceId: savedSpace._id
                }));
                await SpaceElementModel.insertMany(elements);
            }

            return { message: "Konfiguracija prostora uspešno importovana i čeka odobrenje." };
        } 
        catch (error: any) {
            throw new Error("Greška pri importovanju JSON fajla: " + error.message);
        }
    }

    async getSpacesByManager(managerId: string) {
        try {
            const spaces = await SpaceModel.find({ managerId });
            
            const spacesWithElements = await Promise.all(spaces.map(async (space) => {
                const elements = await SpaceElementModel.find({ spaceId: space._id });
                return {
                    ...space.toObject(),
                    elements
                };
            }));

            return spacesWithElements;
        } 
        catch (error: any) {
            throw new Error("Greška pri dohvatanju prostora menadžera: " + error.message);
        }
    }

    async addReview(memberId: string, username: string, spaceId: string, reviewData: any) {
        const newReview = new ReviewModel({
            memberId,
            username,
            spaceId,
            text: reviewData.text,
            sentiment: reviewData.sentiment,
            createdAt: new Date()
        });

        await newReview.save();

        const updateField = reviewData.sentiment === 'like' ? { likes: 1 } : { dislikes: 1 };
        await SpaceModel.findByIdAndUpdate(spaceId, { $inc: updateField });

        return { message: "Recenzija uspešno dodata." };
    }

    async getPendingSpaces() {
        try {
            return await SpaceModel.find({ status: 'pending' });
        } 
        catch (error: any) {
            throw new Error("Greška pri dohvatanju zahteva za prostore: " + error.message);
        }
    }

    async canUserComment(memberId: string, spaceId: string): Promise<boolean> {
        const reservationCount = await ReservationModel.countDocuments({
            memberId,
            spaceId,
            status: 'confirmed'
        });

        if (reservationCount === 0)
            return false;

        const reviewCount = await ReviewModel.countDocuments({
            memberId,
            spaceId
        });

        return reviewCount < reservationCount;
    }

    async isUserBannedFromSpace(memberId: string, spaceId: string): Promise<boolean> {
        const space = await SpaceModel.findById(spaceId);
        if (!space) 
            throw new Error("Prostor nije pronađen.");

        const violations = await ReservationModel.countDocuments({
            memberId,
            spaceId,
            status: 'no_show'
        });

        return violations >= space.maxViolations;
    }

    async getSpaceElements(spaceId: string) {
        return await SpaceElementModel.find({ spaceId });
    }

}