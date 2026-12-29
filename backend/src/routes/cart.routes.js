import { Router } from 'express';
import * as controller from '../controllers/cart.controller.js';
import { authenticate } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { addCartItemSchema, updateCartItemSchema } from '../validators/cart.validators.js';

const router = Router();

router.use(authenticate); // every cart route needs a logged-in user

router.get('/', controller.getCart);
router.post('/items', validate(addCartItemSchema), controller.addItem);
router.patch('/items/:itemId', validate(updateCartItemSchema), controller.updateItem);
router.delete('/items/:itemId', controller.removeItem);
router.delete('/', controller.clear);

export default router;