import { Router } from 'express';
import { SpaceController } from '../controllers/space.controller';
import { authMiddleware, adminOnly, managerOnly, optionalAuth } from '../middleware/auth.middleware';
import { spaceUpload } from '../middleware/upload.middleware';

const router = Router();
const spaceController = new SpaceController();

// admin endpoints
router.put('/approve/:id', authMiddleware, adminOnly, (req, res) => spaceController.approveSpace(req, res));
router.get('/pending', authMiddleware, adminOnly, (req, res) => spaceController.getPendingSpaces(req, res));

// manager endpoints
router.post(
    '/create',
    authMiddleware,
    managerOnly,
    spaceUpload.fields([
        { name: 'mainImage', maxCount: 1 },
        { name: 'gallery', maxCount: 5 }
    ]),
    (req, res) => spaceController.createSpace(req, res)
);
router.put(
    '/update/:id',
    authMiddleware,
    managerOnly,
    spaceUpload.fields([
        { name: 'mainImage', maxCount: 1 },
        { name: 'gallery', maxCount: 5 }
    ]),
    (req, res) => spaceController.updateSpace(req, res)
);
router.get('/manager', authMiddleware, managerOnly, (req, res) => spaceController.getSpacesByManager(req, res));

// public endpoints
router.get('/count-top5', (req, res) => spaceController.getCountAndTop5(req, res));
router.get('/cities', (req, res) => spaceController.getActiveCities(req, res));
router.get('/:id', (req, res) => spaceController.getSpaceDetails(req, res));
router.get('/:id/elements', (req, res) => spaceController.getSpaceElements(req, res));

// public search (optionalAuth for role-based filtering)
router.post('/search', optionalAuth, (req, res) => spaceController.searchSpaces(req, res));
router.post('/:id/review', authMiddleware, (req, res) => spaceController.addReview(req, res));
router.post('/:id/like', authMiddleware, (req, res) => spaceController.likeSpace(req, res));
router.post('/:id/dislike', authMiddleware, (req, res) => spaceController.dislikeSpace(req, res));
router.get('/:id/can-comment', authMiddleware, (req, res) => spaceController.canUserComment(req, res));
router.get('/:id/can-react', authMiddleware, (req, res) => spaceController.canUserReact(req, res));
router.get('/:id/is-banned', authMiddleware, (req, res) => spaceController.isUserBanned(req, res));

export default router;