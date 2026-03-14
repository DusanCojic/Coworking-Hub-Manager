import { Request, Response } from 'express';
import { SpaceService } from '../services/space.service';
import { authMiddleware, adminOnly, managerOnly } from '../middleware/auth.middleware';

const spaceService = new SpaceService();

export class SpaceController {

    async getCountAndTop5(req: Request, res: Response) {
        try {
            const result = await spaceService.getCountAndTop5();
            res.status(200).json(result);
        }
        catch (error: any) {
            res.status(500).json({ message: error.message });
        }
    }

    async getActiveCities(req: Request, res: Response) {
        try {
            const cities = await spaceService.getActiveCities();
            res.status(200).json(cities);
        } 
        catch (error: any) {
            res.status(500).json({ message: error.message });
        }
    }

    async searchSpaces(req: any, res: Response) {
        try {
            const filters = req.body;
            const userRole = req.user ? req.user.role : undefined;
            const spaces = await spaceService.searchSpaces(filters, userRole);
            res.status(200).json(spaces);
        } 
        catch (error: any) {
            res.status(500).json({ message: error.message });
        }
    }

    async getSpaceDetails(req: Request, res: Response) {
        try {
            const spaceId = req.params.id as string;
            const data = await spaceService.getSpaceDetails(spaceId);
            res.status(200).json(data);
        } 
        catch (error: any) {
            res.status(404).json({ message: error.message });
        }
    }

    async createSpace(req: any, res: Response) {
        try {
            const managerId = req.user.userId as string;
            const spaceData: any = { ...req.body };

            if (spaceData.elements && typeof spaceData.elements === 'string') {
                try { spaceData.elements = JSON.parse(spaceData.elements); } catch {}
            }

            if (req.files) {
                const files: any = req.files;
                if (files.mainImage && files.mainImage[0]) {
                    spaceData.mainImage = `/uploads/space_images/${files.mainImage[0].filename}`;
                }
                if (files.gallery) {
                    spaceData.gallery = files.gallery.map((f: any) => `/uploads/space_images/${f.filename}`);
                }
            }

            const result = await spaceService.createSpace(managerId, spaceData);
            res.status(201).json(result);
        } 
        catch (error: any) {
            res.status(400).json({ message: error.message });
        }
    }

    async updateSpace(req: any, res: Response) {
        try {
            const managerId = req.user.userId as string;
            const spaceId = req.params.id as string;
            const spaceData: any = { ...req.body };

            if (spaceData.elements && typeof spaceData.elements === 'string') {
                try { spaceData.elements = JSON.parse(spaceData.elements); } catch {}
            }

            if (req.files) {
                const files: any = req.files;
                if (files.mainImage && files.mainImage[0]) {
                    spaceData.mainImage = `/uploads/space_images/${files.mainImage[0].filename}`;
                }
                if (files.gallery) {
                    spaceData.gallery = files.gallery.map((f: any) => `/uploads/space_images/${f.filename}`);
                }
            }

            const result = await spaceService.updateSpace(managerId, spaceId, spaceData);
            res.status(200).json(result);
        }
        catch (error: any) {
            res.status(400).json({ message: error.message });
        }
    }

    async approveSpace(req: Request, res: Response) {
        try {
            const spaceId = req.params.id as string;
            const result = await spaceService.approveSpace(spaceId);
            res.status(200).json(result);
        } 
        catch (error: any) {
            res.status(404).json({ message: error.message });
        }
    }
    
    async getSpacesByManager(req: any, res: Response) {
        try {
            const managerId = req.user.userId as string;
            const spaces = await spaceService.getSpacesByManager(managerId);
            res.status(200).json(spaces);
        } 
        catch (error: any) {
            res.status(500).json({ message: error.message });
        }
    }

    async addReview(req: any, res: Response) {
        try {
            const memberId = req.user.userId as string;
            const username = req.user.username as string;
            const spaceId = req.params.id as string;
            const reviewData = req.body;
            const result = await spaceService.addReview(memberId, username, spaceId, reviewData);
            res.status(201).json(result);
        } 
        catch (error: any) {
            res.status(400).json({ message: error.message });
        }
    }

    async likeSpace(req: any, res: Response) {
        try {
            const memberId = req.user.userId as string;
            const spaceId = req.params.id as string;
            const result = await spaceService.likeSpace(memberId, spaceId);
            res.status(200).json(result);
        } catch (error: any) {
            res.status(400).json({ message: error.message });
        }
    }

    async dislikeSpace(req: any, res: Response) {
        try {
            const memberId = req.user.userId as string;
            const spaceId = req.params.id as string;
            const result = await spaceService.dislikeSpace(memberId, spaceId);
            res.status(200).json(result);
        } catch (error: any) {
            res.status(400).json({ message: error.message });
        }
    }

    async canUserReact(req: any, res: Response) {
        try {
            const memberId = req.user.userId as string;
            const spaceId = req.params.id as string;
            const allowed = await spaceService.canUserReact(memberId, spaceId);
            res.status(200).json({ canReact: allowed });
        } 
        catch (error: any) {
            res.status(500).json({ message: error.message });
        }
    }

    async getPendingSpaces(req: Request, res: Response) {
        try {
            const spaces = await spaceService.getPendingSpaces();
            res.status(200).json(spaces);
        } 
        catch (error: any) {
            res.status(500).json({ message: error.message });
        }
    }

    async canUserComment(req: any, res: Response) {
        try {
            const memberId = req.user.userId as string;
            const spaceId = req.params.id as string;
            const allowed = await spaceService.canUserComment(memberId, spaceId);
            res.status(200).json({ canComment: allowed });
        } 
        catch (error: any) {
            res.status(500).json({ message: error.message });
        }
    }

    async isUserBanned(req: any, res: Response) {
        try {
            const memberId = req.user.userId as string;
            const spaceId = req.params.id as string;
            const banned = await spaceService.isUserBannedFromSpace(memberId, spaceId);
            res.status(200).json({ banned });
        } 
        catch (error: any) {
            res.status(500).json({ message: error.message });
        }
    }

    async getSpaceElements(req: Request, res: Response) {
        try {
            const spaceId = req.params.id as string;
            const elements = await spaceService.getSpaceElements(spaceId);
            res.status(200).json(elements);
        } 
        catch (error: any) {
            res.status(500).json({ message: error.message });
        }
    }
}
