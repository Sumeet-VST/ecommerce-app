import { Router } from 'express';
import * as controller from '../controllers/payment.controller.js';
import { authenticate } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';

const router = Router();

router.use(authenticate);

router.post('/:orderNumber/start', controller.start);
router.post('/:orderNumber/verify', validate(controller.verifySchema), controller.verify);
router.post('/:orderNumber/cancel', controller.cancel);

export default router;