import { Router } from 'express';
import Part from '../models/Part.js';
import Purchase from '../models/Purchase.js';
import PriceChange from '../models/PriceChange.js';
import { readPublicWriteAuth } from '../middleware/auth.js';
import { asyncHandler, HttpError } from '../middleware/errors.js';
import { searchRegex, parseSort, parsePaging, parseNumber, pick } from '../services/query.js';
import { computeOffers } from '../services/prices.js';
import { PART_SORT_FIELDS } from '../../../shared/rules.js';

const router = Router();
router.use(readPublicWriteAuth);

const EDITABLE = ['name', 'article', 'price', 'category', 'manufacturer', 'description', 'stock', 'tags', 'imageUrl'];

function normalizeBody(body) {
  const data = pick(body, EDITABLE);
  if (typeof data.tags === 'string') {
    data.tags = data.tags.split(',').map((t) => t.trim()).filter(Boolean);
  }
  if (data.price !== undefined) data.price = Number(data.price);
  if (data.stock !== undefined) data.stock = Number(data.stock);
  return data;
}

export function buildPartFilter(query) {
  const filter = {};
  const rx = searchRegex(query.q);
  if (rx) filter.$or = [{ name: rx }, { article: rx }, { manufacturer: rx }, { tags: rx }];
  if (query.category) filter.category = String(query.category);
  const min = parseNumber(query.minPrice);
  const max = parseNumber(query.maxPrice);
  if (min !== undefined || max !== undefined) {
    filter.price = {};
    if (min !== undefined) filter.price.$gte = min;
    if (max !== undefined) filter.price.$lte = max;
  }
  if (query.inStock === 'true') filter.$expr = { $gt: ['$stock', '$reserved'] };
  return filter;
}

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const filter = buildPartFilter(req.query);
    const sort = parseSort(req.query, PART_SORT_FIELDS, 'name');
    const { limit, page, skip } = parsePaging(req.query);
    const [items, total] = await Promise.all([
      Part.find(filter).sort(sort).skip(skip).limit(limit),
      Part.countDocuments(filter),
    ]);
    res.json({ items, total, page, pages: Math.max(1, Math.ceil(total / limit)), limit });
  }),
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const part = await Part.findById(req.params.id).populate('createdBy', 'username displayName');
    if (!part) throw new HttpError(404, 'Деталь не найдена');
    const [offers, purchases, priceChanges] = await Promise.all([
      computeOffers({ partId: part._id }),
      Purchase.find({ part: part._id }).sort({ purchaseDate: -1 }).populate('supplier', 'name'),
      PriceChange.find({ part: part._id }).sort({ effectiveDate: -1 }).populate('supplier', 'name'),
    ]);
    res.json({ part, offers, purchases, priceChanges });
  }),
);

router.post(
  '/',
  asyncHandler(async (req, res) => {
    const part = await Part.create({ ...normalizeBody(req.body), createdBy: req.user._id });
    res.status(201).json(part);
  }),
);

router.put(
  '/:id',
  asyncHandler(async (req, res) => {
    const part = await Part.findById(req.params.id);
    if (!part) throw new HttpError(404, 'Деталь не найдена');
    part.set(normalizeBody(req.body));
    if (part.stock < part.reserved) {
      throw new HttpError(400, 'Ошибка валидации', { stock: `Остаток не может быть меньше резерва (${part.reserved})` });
    }
    await part.save();
    res.json(part);
  }),
);

router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const part = await Part.findByIdAndDelete(req.params.id);
    if (!part) throw new HttpError(404, 'Деталь не найдена');
    await Promise.all([Purchase.deleteMany({ part: part._id }), PriceChange.deleteMany({ part: part._id })]);
    res.json({ ok: true, id: part._id });
  }),
);

export default router;
