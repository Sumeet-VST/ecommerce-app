import { Router } from 'express';
import * as controller from '../controllers/order.controller.js';
import { authenticate } from '../middleware/auth.js';
import { validate, validateQuery } from '../middleware/validate.js';
import { placeOrderSchema, orderListQuerySchema } from '../validators/order.validators.js';
import { cancelOwn } from '../controllers/adminOrder.controller.js';

const router = Router();

router.use(authenticate);

router.post('/', validate(placeOrderSchema), controller.placeOrder);
router.get('/', validateQuery(orderListQuerySchema), controller.listOrders);
router.get('/:orderNumber', controller.getOrder);
router.post('/:orderNumber/cancel', cancelOwn);

export default router;