import { Router } from 'express';
import { authenticate, requireAdmin } from '../middleware/auth.js';
import { validate, validateQuery } from '../middleware/validate.js';
import { uploadImages } from '../middleware/upload.js';
import { sendSuccess } from '../utils/apiResponse.js';
import {
  categorySchema,
  productSchema,
  productQuerySchema,
  variantsSchema,
} from '../validators/catalog.validators.js';
import * as categories from '../controllers/category.controller.js';
import * as products from '../controllers/product.controller.js';
import * as adminOrders from '../controllers/adminOrder.controller.js';
import * as analytics from '../controllers/analytics.controller.js';

const router = Router();

router.use(authenticate, requireAdmin);

router.get('/ping', (req, res) =>
  sendSuccess(res, { admin: req.user.email }, 'Admin access granted')
);

// Categories
router.get('/categories', categories.listAdmin);
router.post('/categories', validate(categorySchema), categories.create);
router.put('/categories/:id', validate(categorySchema), categories.update);
router.delete('/categories/:id', categories.remove);

// Products
router.get('/products', validateQuery(productQuerySchema), products.listAdmin);
router.get('/products/:id', products.getAdmin);
router.post('/products', validate(productSchema), products.create);
router.put('/products/:id', validate(productSchema), products.update);
router.delete('/products/:id', products.remove);
router.get('/orders', adminOrders.list);
router.patch('/orders/:orderNumber/status', adminOrders.updateStatus);
import * as settings from '../controllers/settings.controller.js';

// Product images
router.post('/products/:id/images', uploadImages, products.addImages);
router.delete('/products/:id/images/:imageId', products.removeImage);
router.patch('/products/:id/images/:imageId/primary', products.makePrimary);

// Product options (variants)
router.put('/products/:id/variants', validate(variantsSchema), products.saveVariants);

router.get('/analytics', analytics.overview);

router.put('/settings', validate(settings.settingsSchema), settings.save);

export default router;