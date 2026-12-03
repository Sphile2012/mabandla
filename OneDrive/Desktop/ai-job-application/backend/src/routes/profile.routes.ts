import { Router } from 'express';
import { asyncHandler } from '../middleware/errorHandler.js';
import { authenticate } from '../middleware/auth.js';
import { getProfile, updateProfile, upsertPreferences } from '../controllers/profile.controller.js';

const router = Router();

router.get('/', authenticate, asyncHandler(getProfile));
router.put('/', authenticate, asyncHandler(updateProfile));
router.put('/preferences', authenticate, asyncHandler(upsertPreferences));

export default router;
