import { Router } from 'express';
import Part from '../models/Part.js';
import Supplier from '../models/Supplier.js';
import Purchase from '../models/Purchase.js';
import PriceChange from '../models/PriceChange.js';
import { asyncHandler } from '../middleware/errors.js';
import { computeOffers } from '../services/prices.js';

const router = Router();

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

router.get(
  '/stats',
  asyncHandler(async (req, res) => {
    const now = new Date();
    const [parts, suppliers, purchases, upcoming, stockAgg] = await Promise.all([
      Part.countDocuments(),
      Supplier.countDocuments({ isActive: true }),
      Purchase.countDocuments(),
      PriceChange.countDocuments({ effectiveDate: { $gt: now } }),
      Part.aggregate([{ $group: { _id: null, units: { $sum: '$stock' }, value: { $sum: { $multiply: ['$stock', '$price'] } } } }]),
    ]);
    res.json({
      parts,
      suppliers,
      purchases,
      upcomingPriceChanges: upcoming,
      stockUnits: stockAgg[0]?.units || 0,
      stockValue: Math.round((stockAgg[0]?.value || 0) * 100) / 100,
      serverTime: now,
    });
  }),
);

/**
 * Полная выгрузка каталога запчастей (детали + предложения поставщиков + история закупок и цен).
 * Отдаётся частями с заголовком Content-Length, чтобы клиент мог показывать прогресс загрузки
 * через XMLHttpRequest (onprogress). Параметр ?throttle=мс замедляет отдачу для наглядности.
 */
router.get(
  '/export',
  asyncHandler(async (req, res) => {
    const [parts, suppliers, purchases, priceChanges, offers] = await Promise.all([
      Part.find().sort({ name: 1 }).lean(),
      Supplier.find().sort({ name: 1 }).lean(),
      Purchase.find().sort({ purchaseDate: -1 }).lean(),
      PriceChange.find().sort({ effectiveDate: -1 }).lean(),
      computeOffers(),
    ]);
    const payload = Buffer.from(
      JSON.stringify({ exportedAt: new Date(), counts: { parts: parts.length, suppliers: suppliers.length }, parts, suppliers, purchases, priceChanges, offers }, null, 2),
      'utf8',
    );
    const throttle = Math.min(Math.max(parseInt(req.query.throttle, 10) || 0, 0), 200);
    const chunkSize = 4 * 1024;

    res.set({
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Length': payload.length,
      'Content-Disposition': 'inline; filename="autoparts-catalog.json"',
      'Cache-Control': 'no-store',
    });
    for (let i = 0; i < payload.length; i += chunkSize) {
      if (res.destroyed) return;
      res.write(payload.subarray(i, i + chunkSize));
      if (throttle) await sleep(throttle);
    }
    res.end();
  }),
);

export default router;
