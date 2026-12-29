import { withTransaction } from '../config/db.js';
import ApiError from '../utils/ApiError.js';
import { slugify, uniqueSlug } from '../utils/slugify.js';
import * as productModel from '../models/product.model.js';
import * as categoryModel from '../models/category.model.js';
import { uploadImage, deleteImages } from './upload.service.js';
import { MAX_IMAGES } from '../middleware/upload.js';

// ---------- Public ----------

export const listPublic = (filters) => productModel.list(filters);

export const getPublicBySlug = async (slug) => {
  const product = await productModel.findOne({ slug, publicOnly: true });
  if (!product) throw ApiError.notFound('Product not found');
  const images = await productModel.getImages(product.id);
  product.images = images.map(({ public_id, ...rest }) => rest);
  product.variants = product.has_variants
    ? await productModel.getVariants(product.id, { activeOnly: true })
    : [];
  return product;
};

export const getRelated = async (slug) => {
  const product = await productModel.findOne({ slug, publicOnly: true });
  if (!product) throw ApiError.notFound('Product not found');
  return productModel.listRelated(product.id, product.category_id);
};

// ---------- Admin ----------

export const listAdmin = (filters) => productModel.list(filters, { admin: true });

export const getAdmin = async (id) => {
  const product = await productModel.findOne({ id });
  if (!product) throw ApiError.notFound('Product not found');
  product.images = await productModel.getImages(id);
  product.variants = await productModel.getVariants(id);
  return product;
};

const assertCategory = async (categoryId) => {
  if (!(await categoryModel.findById(categoryId))) {
    throw ApiError.badRequest('Selected category does not exist');
  }
};

export const create = async (data) => {
  await assertCategory(data.category_id);
  const slug = await uniqueSlug(slugify(data.name), productModel.slugExists);
  const { id } = await productModel.create({ ...data, slug });
  return getAdmin(id);
};

export const update = async (id, data) => {
  await assertCategory(data.category_id);
  if (!(await productModel.update(id, data))) throw ApiError.notFound('Product not found');
  return getAdmin(id);
};

export const remove = async (id) => {
  const images = await productModel.getImages(id);
  const deleted = await productModel.remove(id);
  if (!deleted) throw ApiError.notFound('Product not found');
  await deleteImages(images.map((i) => i.public_id));
};

export const addImages = async (productId, files) => {
  if (!(await productModel.findOne({ id: productId }))) {
    throw ApiError.notFound('Product not found');
  }
  const existing = await productModel.countImages(productId);
  if (existing + files.length > MAX_IMAGES) {
    throw ApiError.badRequest(`A product can have at most ${MAX_IMAGES} images`);
  }

  const settled = await Promise.allSettled(files.map((f) => uploadImage(f.buffer)));
  const uploaded = settled.filter((r) => r.status === 'fulfilled').map((r) => r.value);
  const failed = settled.find((r) => r.status === 'rejected');
  if (failed) {
    await deleteImages(uploaded.map((u) => u.publicId));
    throw failed.reason;
  }

  try {
    await withTransaction(async (client) => {
      let sortOrder = await productModel.nextSortOrder(productId, client);
      const hadImages = (await productModel.countImages(productId, client)) > 0;
      for (const [index, img] of uploaded.entries()) {
        await productModel.addImage(
          {
            productId,
            url: img.url,
            publicId: img.publicId,
            altText: null,
            sortOrder: sortOrder++,
            isPrimary: !hadImages && index === 0,
          },
          client
        );
      }
    });
  } catch (err) {
    await deleteImages(uploaded.map((u) => u.publicId));
    throw err;
  }

  return productModel.getImages(productId);
};

export const removeImage = async (productId, imageId) => {
  const image = await withTransaction(async (client) => {
    const found = await productModel.findImage(productId, imageId, client);
    if (!found) throw ApiError.notFound('Image not found');
    await productModel.deleteImage(imageId, client);
    if (found.is_primary) await productModel.promoteFirstImage(productId, client);
    return found;
  });
  await deleteImages([image.public_id]);
  return productModel.getImages(productId);
};

export const setPrimaryImage = async (productId, imageId) => {
  await withTransaction(async (client) => {
    if (!(await productModel.findImage(productId, imageId, client))) {
      throw ApiError.notFound('Image not found');
    }
    await productModel.clearPrimary(productId, client);
    await productModel.markPrimary(imageId, client);
  });
  return productModel.getImages(productId);
};

// ---------- Variants (admin) ----------

const variantLabel = (attributes) =>
  Object.keys(attributes).sort().map((k) => attributes[k]).join(' / ');

const attributesKey = (attributes) =>
  JSON.stringify(
    Object.keys(attributes).sort().map((k) => [k.toLowerCase(), attributes[k].toLowerCase()])
  );

export const replaceVariants = async (productId, variants) => {
  const product = await productModel.findOne({ id: productId });
  if (!product) throw ApiError.notFound('Product not found');

  const combos = new Set();
  const skus = new Set();
  for (const v of variants) {
    const key = attributesKey(v.attributes);
    if (combos.has(key)) throw ApiError.badRequest('Two options have the same combination');
    combos.add(key);
    if (v.sku) {
      const sku = v.sku.toLowerCase();
      if (skus.has(sku)) throw ApiError.badRequest('Two options share the same SKU');
      skus.add(sku);
    }
    if (v.price === null && v.sale_price !== null && v.sale_price >= product.price) {
      throw ApiError.badRequest(
        `Sale price for "${variantLabel(v.attributes)}" must be lower than the product price`
      );
    }
  }

  const keepIds = variants.filter((v) => v.id).map((v) => v.id);
  if (new Set(keepIds).size !== keepIds.length) throw ApiError.badRequest('Duplicate option id');

  try {
    await withTransaction(async (client) => {
      const existing = await productModel.getVariantIds(productId, client);
      if (keepIds.some((id) => !existing.includes(id))) throw ApiError.badRequest('Unknown option id');

      await productModel.deleteVariantsExcept(productId, keepIds, client);
      for (const v of variants) {
        const data = { ...v, label: variantLabel(v.attributes) };
        if (v.id) await productModel.updateVariant(v.id, productId, data, client);
        else await productModel.insertVariant(productId, data, client);
      }
      await productModel.setHasVariants(productId, variants.length > 0, client);
      if (variants.length > 0) await productModel.removeCartLinesWithoutVariant(productId, client);
    });
  } catch (err) {
    if (err.code === '23505') {
      throw ApiError.conflict('An option SKU or option combination is already in use');
    }
    throw err;
  }

  return productModel.getVariants(productId);
};