import { Router } from 'express';
import { SpaceController } from '../controllers/space.controller';
import { authMiddleware, adminOnly, managerOnly } from '../middleware/auth.middleware';
import { spaceUpload } from '../middleware/upload.middleware';

const router = Router();
const spaceController = new SpaceController();

// public endpoints
router.get('/count-top5', (req, res) => spaceController.getCountAndTop5(req, res));
router.get('/cities', (req, res) => spaceController.getActiveCities(req, res));
router.post('/search', authMiddleware, (req, res) => spaceController.searchSpaces(req, res));
router.get('/:id', (req, res) => spaceController.getSpaceDetails(req, res));
router.get('/:id/elements', (req, res) => spaceController.getSpaceElements(req, res));

// member endpoints
router.post('/:id/review', authMiddleware, (req, res) => spaceController.addReview(req, res));
router.get('/:id/can-comment', authMiddleware, (req, res) => spaceController.canUserComment(req, res));
router.get('/:id/is-banned', authMiddleware, (req, res) => spaceController.isUserBanned(req, res));

// manager endpoints
router.post(
    '/create',
    authMiddleware,
    managerOnly,
    // accept one mainImage and up to 10 gallery files
    spaceUpload.fields([
        { name: 'mainImage', maxCount: 1 },
        { name: 'gallery', maxCount: 10 }
    ]),
    (req, res) => spaceController.createSpace(req, res)
);
router.post('/import', authMiddleware, managerOnly, (req, res) => spaceController.importSpace(req, res));
router.get('/manager', authMiddleware, managerOnly, (req, res) => spaceController.getSpacesByManager(req, res));

// admin endpoints
router.put('/approve/:id', authMiddleware, adminOnly, (req, res) => spaceController.approveSpace(req, res));
router.get('/pending', authMiddleware, adminOnly, (req, res) => spaceController.getPendingSpaces(req, res));

export default router;