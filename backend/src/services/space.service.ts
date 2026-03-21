import { ReservationModel } from "../schemas/reservation.schema";
import { ReactionModel } from "../schemas/reaction.schema";
import { ReviewModel } from "../schemas/review.schema";
import { SpaceElementModel } from "../schemas/space-element.schema";
import { SpaceModel } from "../schemas/space.schema";
import { UserModel } from "../schemas/user.schema";

export class SpaceService {

    private readonly baseUrl = "http://localhost:4000";

    private getImageUrl(dbPath: string | undefined): string {
        if (!dbPath) return "";
        if (dbPath.startsWith('http')) return dbPath;
        
        const fileName = dbPath.replace(/\\/g, '/').split('/').pop();
        return `${this.baseUrl}/uploads/space_images/${fileName}`;
    }

    private transformSpace(space: any) {
        const spaceObj = space.toObject ? space.toObject() : space;
        return {
            ...spaceObj,
            mainImage: this.getImageUrl(spaceObj.mainImage),
            gallery: spaceObj.gallery ? spaceObj.gallery.map((img: string) => this.getImageUrl(img)) : []
        };
    }

    private validateElements(elementsArray: any[]) {
        const namedPrivateElements = elementsArray.filter(
            (e: any) => e.type === 'office' || e.type === 'conference_room'
        );
        const normalizedNames = namedPrivateElements.map((e: any) =>
            String(e.name || '').trim().toLowerCase()
        );
        const uniqueNames = new Set(normalizedNames);

        if (uniqueNames.size !== normalizedNames.length)
            throw new Error("Sve kancelarije i konferencijske sale moraju imati jedinstvena imena.");

        const hasOpenSpace = elementsArray.some((e: any) => e.type === 'open_space' && e.capacity >= 5);
        if (!hasOpenSpace)
            throw new Error("Prostor mora imati bar jedan otvoreni prostor sa najmanje 5 stolova.");
    }

    async getCountAndTop5() {
        try {
            const totalSpaces = await SpaceModel.countDocuments({ status: 'active' });
            const topSpaces = await SpaceModel.find({ status: 'active' })
                .sort({ likes: -1 })
                .limit(5);

            return {
                totalSpaces,
                topSpaces: topSpaces.map(space => this.transformSpace(space))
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

        if (userRole === 'member' && filters.type) {
            const spaceIds = spaces.map(s => s._id);
            let elementQuery: any = { 
                spaceId: { $in: spaceIds },
                type: filters.type 
            };

            if (filters.type === 'office' && filters.capacity)
                elementQuery.capacity = { $gte: Number(filters.capacity) };

            const matchingElements = await SpaceElementModel.find(elementQuery);
            const validSpaceIds = matchingElements.map(e => e.spaceId.toString());
            spaces = spaces.filter(s => validSpaceIds.includes(s._id!.toString()));
        }

        return spaces.map(space => this.transformSpace(space));
    }

    async getSpaceDetails(spaceId: string) {
        const space = await SpaceModel.findById(spaceId);
        if (!space) throw new Error("Prostor nije pronađen.");

        const manager = await UserModel.findById(space.managerId, 'firstName lastName username');

        const lastComments = await ReviewModel.find({ spaceId: space._id })
            .sort({ createdAt: -1 })
            .limit(10);

        const transformedSpace = this.transformSpace(space);
        const managerData = manager
            ? {
                id: manager._id,
                fullName: `${manager.firstName} ${manager.lastName}`.trim(),
                username: manager.username
            }
            : null;

        return {
            space: {
                ...transformedSpace,
                manager: managerData
            },
            lastComments
        };
    }

    async createSpace(managerId: string, spaceData: any) {
        const manager = await UserModel.findById(managerId);
        if (!manager) throw new Error("Menadžer nije pronađen.");
        
        const companyName = manager.companyName;
        if (!companyName) throw new Error("Menadžer nema dodeljenu kompaniju.");

        if (spaceData.elements && typeof spaceData.elements === 'string') {
            try {
                spaceData.elements = JSON.parse(spaceData.elements);
            } catch {
                throw new Error("Nevalidan format elemenata.");
            }
        }

        if (!spaceData.mainImage) throw new Error("Glavna slika prostora je obavezna.");

        if (Array.isArray(spaceData.gallery) && spaceData.gallery.length > 5)
            throw new Error("Galerija može imati najviše 5 slika.");

        const elementsArray = Array.isArray(spaceData.elements) ? spaceData.elements : [];

        this.validateElements(elementsArray);
    

        const newSpace = new SpaceModel({
            ...spaceData,
            managerId,
            companyName,
            location: {
                lat: Number(spaceData['location.lat'] || (spaceData.location && spaceData.location.lat)),
                lng: Number(spaceData['location.lng'] || (spaceData.location && spaceData.location.lng))
            },
            status: 'pending',
            likes: 0,
            dislikes: 0
        });

        const savedSpace = await newSpace.save();

        if (elementsArray.length > 0) {
            const elements = elementsArray.map((e: any) => ({
                ...e,
                spaceId: savedSpace._id
            }));
            await SpaceElementModel.insertMany(elements);
        }

        return { message: "Prostor je kreiran i poslat na odobrenje." };
    }

    async updateSpace(managerId: string, spaceId: string, spaceData: any) {
        const existingSpace = await SpaceModel.findOne({ _id: spaceId, managerId });
        if (!existingSpace) throw new Error("Prostor nije pronađen ili nemate dozvolu za izmenu.");

        if (spaceData.elements && typeof spaceData.elements === 'string') {
            try {
                spaceData.elements = JSON.parse(spaceData.elements);
            } catch {
                throw new Error("Nevalidan format elemenata.");
            }
        }

        if (spaceData.gallery && !Array.isArray(spaceData.gallery)) {
            spaceData.gallery = [spaceData.gallery];
        }

        if (Array.isArray(spaceData.gallery) && spaceData.gallery.length > 5)
            throw new Error("Galerija može imati najviše 5 slika.");

        const elementsArray = Array.isArray(spaceData.elements) ? spaceData.elements : [];
        this.validateElements(elementsArray);

        const updatedData: any = {
            name: spaceData.name,
            city: spaceData.city,
            address: spaceData.address,
            pricePerHour: Number(spaceData.pricePerHour)
        };

        if (spaceData.description !== undefined) {
            updatedData.description = spaceData.description;
        }

        if (spaceData.maxViolations !== undefined) {
            updatedData.maxViolations = Number(spaceData.maxViolations);
        }

        const hasLat = spaceData['location.lat'] !== undefined || (spaceData.location && spaceData.location.lat !== undefined);
        const hasLng = spaceData['location.lng'] !== undefined || (spaceData.location && spaceData.location.lng !== undefined);
        if (hasLat && hasLng) {
            updatedData.location = {
                lat: Number(spaceData['location.lat'] || (spaceData.location && spaceData.location.lat)),
                lng: Number(spaceData['location.lng'] || (spaceData.location && spaceData.location.lng))
            };
        }

        if (spaceData.mainImage) {
            updatedData.mainImage = spaceData.mainImage;
        }

        if (spaceData.gallery) {
            updatedData.gallery = spaceData.gallery;
        }

        await SpaceModel.findByIdAndUpdate(spaceId, updatedData, { new: true });

        await SpaceElementModel.deleteMany({ spaceId });
        if (elementsArray.length > 0) {
            const elements = elementsArray.map((e: any) => ({
                ...e,
                spaceId
            }));
            await SpaceElementModel.insertMany(elements);
        }

        return { message: "Prostor je uspešno izmenjen." };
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

    async getSpacesByManager(managerId: string) {
        try {
            const spaces = await SpaceModel.find({ managerId });
            const spacesWithElements = await Promise.all(spaces.map(async (space) => {
                const elements = await SpaceElementModel.find({ spaceId: space._id });
                const transformed = this.transformSpace(space);
                return { ...transformed, elements };
            }));
            return spacesWithElements;
        } 
        catch (error: any) {
            throw new Error("Greška pri dohvatanju prostora menadžera: " + error.message);
        }
    }

    async addReview(memberId: string, username: string, spaceId: string, reviewData: any) {
        const canComment = await this.canUserComment(memberId, spaceId);
        if (!canComment)
            throw new Error("Korisnik ne može ostaviti recenziju za ovaj prostor.");

        const newReview = new ReviewModel({
            memberId,
            username,
            spaceId,
            text: reviewData.text,
            createdAt: new Date()
        });

        await newReview.save();
        return { message: "Recenzija uspešno dodata." };
    }

    async getPendingSpaces() {
        try {
            const spaces = await SpaceModel.find({ status: 'pending' });
            return spaces.map(space => this.transformSpace(space));
        } 
        catch (error: any) {
            throw new Error("Greška pri dohvatanju zahteva za prostore: " + error.message);
        }
    }

    async likeSpace(memberId: string, spaceId: string) {
        const canReact = await this.canUserReact(memberId, spaceId);
        if (!canReact)
            throw new Error("Nemate pravo na lajkovanje ovog prostora.");

        const reaction = new ReactionModel({
            memberId,
            spaceId,
            type: 'like',
            createdAt: new Date()
        });
        await reaction.save();

        const updated = await SpaceModel.findByIdAndUpdate(spaceId, { $inc: { likes: 1 } });
        if (!updated) throw new Error("Prostor nije pronađen.");
        return { message: "Prostor je lajkovan." };
    }

    async dislikeSpace(memberId: string, spaceId: string) {
        const canReact = await this.canUserReact(memberId, spaceId);
        if (!canReact)
            throw new Error("Nemate pravo na dislajkovanje ovog prostora.");

        const reaction = new ReactionModel({
            memberId,
            spaceId,
            type: 'dislike',
            createdAt: new Date()
        });
        await reaction.save();

        const updated = await SpaceModel.findByIdAndUpdate(spaceId, { $inc: { dislikes: 1 } });
        if (!updated) throw new Error("Prostor nije pronađen.");
        return { message: "Prostor je dislajkovan." };
    }

    async canUserReact(memberId: string, spaceId: string): Promise<boolean> {
        const reservationCount = await ReservationModel.countDocuments({
            memberId, spaceId, status: 'confirmed'
        });

        if (reservationCount === 0)
            return false;

        const reactionCount = await ReactionModel.countDocuments({ memberId, spaceId });
        return reactionCount < reservationCount;
    }

    async canUserComment(memberId: string, spaceId: string): Promise<boolean> {
        const reservationCount = await ReservationModel.countDocuments({
            memberId, spaceId, status: 'confirmed'
        });

        if (reservationCount === 0)
            return false;

        const reviewCount = await ReviewModel.countDocuments({ memberId, spaceId });
        return reviewCount < reservationCount;
    }

    async isUserBannedFromSpace(memberId: string, spaceId: string): Promise<boolean> {
        const space = await SpaceModel.findById(spaceId);
        if (!space)
            throw new Error("Prostor nije pronađen.");

        const violations = await ReservationModel.countDocuments({
            memberId, spaceId, status: 'no_show'
        });
        return violations >= space.maxViolations;
    }

    async getSpaceElements(spaceId: string) {
        return await SpaceElementModel.find({ spaceId });
    }
}