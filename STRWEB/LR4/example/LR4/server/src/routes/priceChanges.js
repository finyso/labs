import { Router } from 'express';
import PriceChange from '../models/PriceChange.js';
import Part from '../models/Part.js';
import Supplier from '../models/Supplier.js';
import { readPublicWriteAuth } from '../middleware/auth.js';
import { asyncHandler, HttpError } from '../middleware/errors.js';
import { searchRegex, parseSort, parsePaging, isObjectId, pick } from '../services/query.js';
import { computeOffers } from '../services/prices.js';
import { PRICE_CHANGE_SORT_FIELDS } from '../../../shared/rules.js';

const router = Router();
router.use(readPublicWriteAuth);

const EDITABLE = ['supplier', 'part', 'effectiveDate', 'newPrice', 'note'];

async function ensureRefs({ supplier, part }) {
  const errors = {};
  if (supplier !== undefined && !(isObjectId(supplier) && (await Supplier.exists({ _id: supplier })))) {
    errors.supplier = 'Поставщик не найден';
  }
  if (part !== undefined && !(isObjectId(part) && (await Part.exists({ _id: part })))) {
    errors.part = 'Деталь не найдена';
  }
  if (Object.keys(errors).length) throw new HttpError(400, 'Ошибка валидации', errors);
}

// Текущие закупочные цены по всем парам «поставщик — деталь» (для PriceTracker)
router.get(
  '/current',
  asyncHandler(async (req, res) => {
    const partId = isObjectId(req.query.part) ? req.query.part : undefined;
    const supplierId = isObjectId(req.query.supplier) ? req.query.supplier : undefined;
    const offers = await computeOffers({ partId, supplierId });
    offers.sort((a, b) => Math.abs(b.changePercent) - Math.abs(a.changePercent));
    res.json({ generatedAt: new Date(), offers });
  }),
);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const filter = {};
    if (isObjectId(req.query.supplier)) filter.supplier = req.query.supplier;
    if (isObjectId(req.query.part)) filter.part = req.query.part;
    if (req.query.when === 'upcoming') filter.effectiveDate = { $gt: new Date() };
    if (req.query.when === 'past') filter.effectiveDate = { $lte: new Date() };
    const rx = searchRegex(req.query.q);
    if (rx) {
      const [parts, suppliers] = await Promise.all([
        Part.find({ $or: [{ name: rx }, { article: rx }] }).distinct('_id'),
        Supplier.find({ name: rx }).distinct('_id'),
      ]);
      filter.$or = [{ part: { $in: parts } }, { supplier: { $in: suppliers } }, { note: rx }];
    }
    const sort = parseSort(req.query, PRICE_CHANGE_SORT_FIELDS, 'effectiveDate');
    const { limit, page, skip } = parsePaging(req.query, 20);
    const [items, total] = await Promise.all([
      PriceChange.find(filter).sort(sort).skip(skip).limit(limit).populate('supplier', 'name').populate('part', 'name article'),
      PriceChange.countDocuments(filter),
    ]);
    res.json({ items, total, page, pages: Math.max(1, Math.ceil(total / limit)), limit });
  }),
);

router.post(
  '/',
  asyncHandler(async (req, res) => {
    const data = pick(req.body, EDITABLE);
    await ensureRefs({ supplier: data.supplier ?? '', part: data.part ?? '' });
    const change = await PriceChange.create({ ...data, createdBy: req.user._id });
    await change.populate([{ path: 'supplier', select: 'name' }, { path: 'part', select: 'name article' }]);
    res.status(201).json(change);
  }),
);

router.put(
  '/:id',
  asyncHandler(async (req, res) => {
    const change = await PriceChange.findById(req.params.id);
    if (!change) throw new HttpError(404, 'Изменение цены не найдено');
    const data = pick(req.body, EDITABLE);
    await ensureRefs(data);
    change.set(data);
    await change.save();
    await change.populate([{ path: 'supplier', select: 'name' }, { path: 'part', select: 'name article' }]);
    res.json(change);
  }),
);

router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const change = await PriceChange.findByIdAndDelete(req.params.id);
    if (!change) throw new HttpError(404, 'Изменение цены не найдено');
    res.json({ ok: true, id: change._id });
  }),
);

export default router;
