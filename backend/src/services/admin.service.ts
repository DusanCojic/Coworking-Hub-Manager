import { UserModel } from "../schemas/user.schema";
import { SpaceService } from "./space.service";

export class AdminService {

    private spaceService = new SpaceService();

    async getRegistrations() {
        return await UserModel.find({ status: 'pending' }).select('-password');
    }

    async approveRegistration(id: string) {
        const updated = await UserModel.findByIdAndUpdate(
            id,
            { status: 'active' },
            { new: true }
        );
        if (!updated) throw new Error("Registracija nije pronađena.");
        return { message: "Korisnik je odobren." };
    }

    async rejectRegistration(id: string) {
        const deleted = await UserModel.findOneAndDelete({ _id: id, status: 'pending' });
        if (!deleted) throw new Error("Registracija nije pronađena ili je već obrađena.");
        return { message: "Registracija je odbijena." };
    }

    async getUsers() {
        return await UserModel.find().select('-password');
    }

    async updateUser(id: string, updateData: any) {
        delete updateData.password;
        const updated = await UserModel.findByIdAndUpdate(
            id,
            { $set: updateData },
            { new: true, runValidators: true }
        ).select('-password');
        if (!updated) throw new Error("Korisnik nije pronađen.");
        return updated;
    }

    async deleteUser(id: string) {
        const deleted = await UserModel.findByIdAndDelete(id);
        if (!deleted) throw new Error("Korisnik nije pronađen.");
        return { message: "Korisnik je obrisan." };
    }

    async getPendingSpaces() {
        return await this.spaceService.getPendingSpaces();
    }

    async approveSpace(spaceId: string) {
        return await this.spaceService.approveSpace(spaceId);
    }
}
