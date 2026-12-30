import { Router } from 'express';
import * as controller from '../controllers/address.controller.js';
import { authenticate } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';

const router = Router();
router.use(authenticate);

router.get('/', controller.list);
router.post('/', validate(controller.addressSchema), controller.create);
router.put('/:id', validate(controller.addressSchema), controller.update);
router.patch('/:id/default', controller.makeDefault);
router.delete('/:id', controller.remove);

export default router;