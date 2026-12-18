import { Router } from 'express';
import Order from '../models/Order.js';
import Part from '../models/Part.js';
import Purchase from '../models/Purchase.js';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler, HttpError } from '../middleware/errors.js';
import { isObjectId } from '../services/query.js';

// Цепочка оформления заказа (вариант 7): проверка наличия → резервирование → уведомление поставщику.
// Каждый шаг — отдельный запрос, клиент выполняет их последовательно (Promise + async/await).
const router = Router();
router.use(requireAuth);

function normalizeItems(raw) {
  if (!Array.isArray(raw) || raw.length === 0) {
    throw new HttpError(400, 'Ошибка валидации', { items: 'Корзина пуста' });
  }
  if (raw.length > 50) throw new HttpError(400, 'Ошибка валидации', { items: 'Не больше 50 позиций' });
  const merged = new Map();
  for (const it of raw) {
    const qty = Number(it?.quantity);
    if (!isObjectId(it?.part)) throw new HttpError(400, 'Ошибка валидации', { items: 'Некорректный идентификатор детали' });
    if (!Number.isInteger(qty) || qty < 1 || qty > 1000) {
      throw new HttpError(400, 'Ошибка валидации', { items: 'Количество — целое число от 1 до 1000' });
    }
    merged.set(it.part, (merged.get(it.part) || 0) + qty);
  }
  return [...merged].map(([part, quantity]) => ({ part, quantity }));
}

async function checkAvailability(items) {
  const parts = await Part.find({ _id: { $in: items.map((i) => i.part) } });
  const byId = new Map(parts.map((p) => [p._id.toString(), p]));
  return items.map(({ part, quantity }) => {
    const p = byId.get(part);
    const available = p ? Math.max(0, p.stock - p.reserved) : 0;
    return {
      part,
      name: p?.name || 'Неизвестная деталь',
      article: p?.article,
      price: p?.price || 0,
      requested: quantity,
      available,
      ok: Boolean(p) && available >= quantity,
    };
  });
}

// Шаг 1: проверка наличия
router.post(
  '/check',
  asyncHandler(async (req, res) => {
    const items = normalizeItems(req.body?.items);
    const result = await checkAvailability(items);
    res.json({ ok: result.every((r) => r.ok), items: result });
  }),
);

// Шаг 2: резервирование (атомарно по каждой позиции; при неудаче откатываем уже сделанное)
router.post(
  '/reserve',
  asyncHandler(async (req, res) => {
    const items = normalizeItems(req.body?.items);
    const done = [];
    const orderItems = [];
    try {
      for (const { part, quantity } of items) {
        const updated = await Part.findOneAndUpdate(
          { _id: part, $expr: { $gte: [{ $subtract: ['$stock', '$reserved'] }, quantity] } },
          { $inc: { reserved: quantity } },
          { new: true },
        );
        if (!updated) throw new HttpError(409, 'Недостаточно товара для резервирования', { items: part });
        done.push({ part, quantity });
        orderItems.push({ part, quantity, price: updated.price });
      }
      const total = Math.round(orderItems.reduce((s, i) => s + i.price * i.quantity, 0) * 100) / 100;
      const order = await Order.create({ user: req.user._id, items: orderItems, total, status: 'reserved' });
      res.status(201).json(order);
    } catch (err) {
      await Promise.all(done.map(({ part, quantity }) => Part.updateOne({ _id: part }, { $inc: { reserved: -quantity } })));
      throw err;
    }
  }),
);

// Шаг 3: уведомление поставщику — по каждой позиции выбирается поставщик последней закупки
router.post(
  '/:id/notify',
  asyncHandler(async (req, res) => {
    const order = await Order.findOne({ _id: req.params.id, user: req.user._id }).populate('items.part', 'name article');
    if (!order) throw new HttpError(404, 'Заказ не найден');
    if (order.status !== 'reserved') throw new HttpError(409, `Нельзя уведомить поставщика: статус заказа «${order.status}»`);

    const bySupplier = new Map();
    for (const item of order.items) {
      const last = await Purchase.findOne({ part: item.part._id }).sort({ purchaseDate: -1 }).populate('supplier', 'name');
      if (!last?.supplier) continue;
      const key = last.supplier._id.toString();
      if (!bySupplier.has(key)) bySupplier.set(key, { supplier: last.supplier, lines: [] });
      bySupplier.get(key).lines.push(`${item.part.name} (${item.part.article}) × ${item.quantity}`);
    }
    order.notifications = [...bySupplier.values()].map(({ supplier, lines }) => ({
      supplier: supplier._id,
      message: `Заказ №${order._id.toString().slice(-6)} зарезервирован. Просим подготовить пополнение: ${lines.join('; ')}`,
      sentAt: new Date(),
    }));
    order.status = 'notified';
    await order.save();
    await order.populate('notifications.supplier', 'name');
    res.json(order);
  }),
);

router.post(
  '/:id/cancel',
  asyncHandler(async (req, res) => {
    const order = await Order.findOne({ _id: req.params.id, user: req.user._id });
    if (!order) throw new HttpError(404, 'Заказ не найден');
    if (order.status === 'cancelled') return res.json(order);
    await Promise.all(
      order.items.map((i) =>
        Part.updateOne({ _id: i.part }, [{ $set: { reserved: { $max: [0, { $subtract: ['$reserved', i.quantity] }] } } }]),
      ),
    );
    order.status = 'cancelled';
    await order.save();
    return res.json(order);
  }),
);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const orders = await Order.find({ user: req.user._id })
      .sort({ createdAt: -1 })
      .limit(50)
      .populate('items.part', 'name article')
      .populate('notifications.supplier', 'name');
    res.json({ items: orders });
  }),
);

export default router;
