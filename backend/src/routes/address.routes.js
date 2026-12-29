import { Router } from 'express';
import * as controller from '../controllers/address.controller.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();
router.get('/', authenticate, controller.list);
export default router;