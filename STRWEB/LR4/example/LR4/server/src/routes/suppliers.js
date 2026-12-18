import { Router } from 'express';
import Supplier from '../models/Supplier.js';
import Purchase from '../models/Purchase.js';
import PriceChange from '../models/PriceChange.js';
import { readPublicWriteAuth } from '../middleware/auth.js';
import { asyncHandler, HttpError } from '../middleware/errors.js';
import { searchRegex, parseSort, parsePaging, parseNumber, pick } from '../services/query.js';
import { computeOffers } from '../services/prices.js';
import { SUPPLIER_SORT_FIELDS } from '../../../shared/rules.js';

const router = Router();
router.use(readPublicWriteAuth);

const EDITABLE = ['name', 'address', 'phone', 'email', 'rating', 'isActive'];

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const filter = {};
    const rx = searchRegex(req.query.q);
    if (rx) filter.$or = [{ name: rx }, { address: rx }, { phone: rx }, { email: rx }];
    const minRating = parseNumber(req.query.minRating);
    if (minRating !== undefined) filter.rating = { $gte: minRating };
    if (req.query.active === 'true') filter.isActive = true;
    if (req.query.active === 'false') filter.isActive = false;

    const sort = parseSort(req.query, SUPPLIER_SORT_FIELDS, 'name');
    const { limit, page, skip } = parsePaging(req.query, 50);
    const [items, total] = await Promise.all([
      Supplier.find(filter).sort(sort).skip(skip).limit(limit).lean(),
      Supplier.countDocuments(filter),
    ]);

    // Сводка закупок по каждому поставщику одним агрегирующим запросом
    const stats = await Purchase.aggregate([
      { $match: { supplier: { $in: items.map((s) => s._id) } } },
      {
        $group: {
          _id: '$supplier',
          purchases: { $sum: 1 },
          units: { $sum: '$quantity' },
          spent: { $sum: { $multiply: ['$quantity', '$unitPrice'] } },
          parts: { $addToSet: '$part' },
          lastPurchase: { $max: '$purchaseDate' },
        },
      },
    ]);
    const byId = new Map(stats.map((s) => [s._id.toString(), s]));
    const enriched = items.map((s) => {
      const st = byId.get(s._id.toString());
      return {
        ...s,
        stats: {
          purchases: st?.purchases || 0,
          units: st?.units || 0,
          spent: Math.round((st?.spent || 0) * 100) / 100,
          partsCount: st?.parts.length || 0,
          lastPurchase: st?.lastPurchase || null,
        },
      };
    });
    res.json({ items: enriched, total, page, pages: Math.max(1, Math.ceil(total / limit)), limit });
  }),
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const supplier = await Supplier.findById(req.params.id);
    if (!supplier) throw new HttpError(404, 'Поставщик не найден');
    const [offers, purchases, priceChanges] = await Promise.all([
      computeOffers({ supplierId: supplier._id }),
      Purchase.find({ supplier: supplier._id }).sort({ purchaseDate: -1 }).populate('part', 'name article'),
      PriceChange.find({ supplier: supplier._id }).sort({ effectiveDate: -1 }).populate('part', 'name article'),
    ]);
    res.json({ supplier, offers, purchases, priceChanges });
  }),
);

router.post(
  '/',
  asyncHandler(async (req, res) => {
    const supplier = await Supplier.create({ ...pick(req.body, EDITABLE), createdBy: req.user._id });
    res.status(201).json(supplier);
  }),
);

router.put(
  '/:id',
  asyncHandler(async (req, res) => {
    const supplier = await Supplier.findById(req.params.id);
    if (!supplier) throw new HttpError(404, 'Поставщик не найден');
    supplier.set(pick(req.body, EDITABLE));
    await supplier.save();
    res.json(supplier);
  }),
);

router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const supplier = await Supplier.findByIdAndDelete(req.params.id);
    if (!supplier) throw new HttpError(404, 'Поставщик не найден');
    await Promise.all([Purchase.deleteMany({ supplier: supplier._id }), PriceChange.deleteMany({ supplier: supplier._id })]);
    res.json({ ok: true, id: supplier._id });
  }),
);

export default router;
