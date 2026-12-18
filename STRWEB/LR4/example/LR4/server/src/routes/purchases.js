import { Router } from 'express';
import Purchase from '../models/Purchase.js';
import Part from '../models/Part.js';
import Supplier from '../models/Supplier.js';
import { readPublicWriteAuth } from '../middleware/auth.js';
import { asyncHandler, HttpError } from '../middleware/errors.js';
import { searchRegex, parseSort, parsePaging, parseDate, isObjectId, pick } from '../services/query.js';
import { PURCHASE_SORT_FIELDS } from '../../../shared/rules.js';

const router = Router();
router.use(readPublicWriteAuth);

const EDITABLE = ['supplier', 'part', 'purchaseDate', 'quantity', 'unitPrice'];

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

// Закупка пополняет склад; при правке/удалении остаток корректируется на разницу
async function adjustStock(partId, delta) {
  if (!delta) return;
  await Part.updateOne({ _id: partId }, [{ $set: { stock: { $max: [0, { $add: ['$stock', delta] }] } } }]);
}

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const filter = {};
    if (isObjectId(req.query.supplier)) filter.supplier = req.query.supplier;
    if (isObjectId(req.query.part)) filter.part = req.query.part;
    const from = parseDate(req.query.dateFrom);
    const to = parseDate(req.query.dateTo);
    if (from || to) {
      filter.purchaseDate = {};
      if (from) filter.purchaseDate.$gte = from;
      if (to) filter.purchaseDate.$lte = new Date(to.getTime() + 24 * 3600 * 1000 - 1);
    }
    const rx = searchRegex(req.query.q);
    if (rx) {
      const [parts, suppliers] = await Promise.all([
        Part.find({ $or: [{ name: rx }, { article: rx }] }).distinct('_id'),
        Supplier.find({ name: rx }).distinct('_id'),
      ]);
      filter.$or = [{ part: { $in: parts } }, { supplier: { $in: suppliers } }];
    }
    const sort = parseSort(req.query, PURCHASE_SORT_FIELDS, 'purchaseDate');
    const { limit, page, skip } = parsePaging(req.query, 20);
    const [items, total] = await Promise.all([
      Purchase.find(filter).sort(sort).skip(skip).limit(limit).populate('supplier', 'name').populate('part', 'name article'),
      Purchase.countDocuments(filter),
    ]);
    res.json({ items, total, page, pages: Math.max(1, Math.ceil(total / limit)), limit });
  }),
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const purchase = await Purchase.findById(req.params.id).populate('supplier', 'name').populate('part', 'name article');
    if (!purchase) throw new HttpError(404, 'Закупка не найдена');
    res.json(purchase);
  }),
);

router.post(
  '/',
  asyncHandler(async (req, res) => {
    const data = pick(req.body, EDITABLE);
    await ensureRefs({ supplier: data.supplier ?? '', part: data.part ?? '' });
    const purchase = await Purchase.create({ ...data, createdBy: req.user._id });
    await adjustStock(purchase.part, purchase.quantity);
    await purchase.populate([{ path: 'supplier', select: 'name' }, { path: 'part', select: 'name article' }]);
    res.status(201).json(purchase);
  }),
);

router.put(
  '/:id',
  asyncHandler(async (req, res) => {
    const purchase = await Purchase.findById(req.params.id);
    if (!purchase) throw new HttpError(404, 'Закупка не найдена');
    const data = pick(req.body, EDITABLE);
    await ensureRefs(data);
    const before = { part: purchase.part, quantity: purchase.quantity };
    purchase.set(data);
    await purchase.save();
    if (before.part.equals(purchase.part)) {
      await adjustStock(purchase.part, purchase.quantity - before.quantity);
    } else {
      await adjustStock(before.part, -before.quantity);
      await adjustStock(purchase.part, purchase.quantity);
    }
    await purchase.populate([{ path: 'supplier', select: 'name' }, { path: 'part', select: 'name article' }]);
    res.json(purchase);
  }),
);

router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const purchase = await Purchase.findByIdAndDelete(req.params.id);
    if (!purchase) throw new HttpError(404, 'Закупка не найдена');
    await adjustStock(purchase.part, -purchase.quantity);
    res.json({ ok: true, id: purchase._id });
  }),
);

export default router;
