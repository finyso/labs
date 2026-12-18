import Purchase from '../models/Purchase.js';
import PriceChange from '../models/PriceChange.js';

const round2 = (n) => Math.round(n * 100) / 100;

/**
 * Закупочные цены по парам «поставщик — деталь» на момент `at`.
 * Действующая цена — последнее уведомление PriceChange с датой ≤ at,
 * если уведомлений нет — цена последней закупки. Также возвращается
 * ближайшее будущее изменение (о нём поставщик предупредил заранее).
 */
export async function computeOffers({ partId, supplierId, at = new Date() } = {}) {
  const match = {};
  if (partId) match.part = partId;
  if (supplierId) match.supplier = supplierId;

  const [purchases, changes] = await Promise.all([
    Purchase.find(match).sort({ purchaseDate: 1 }).populate('supplier', 'name').populate('part', 'name article price').lean(),
    PriceChange.find(match).sort({ effectiveDate: 1 }).populate('supplier', 'name').populate('part', 'name article price').lean(),
  ]);

  const offers = new Map();
  const keyOf = (r) => `${r.supplier?._id}:${r.part?._id}`;
  const ensure = (r) => {
    const key = keyOf(r);
    if (!offers.has(key)) {
      offers.set(key, {
        supplier: r.supplier,
        part: r.part,
        lastPurchase: null,
        totalPurchased: 0,
        currentPrice: null,
        currentSince: null,
        previousPrice: null,
        upcoming: null,
      });
    }
    return offers.get(key);
  };

  for (const p of purchases) {
    if (!p.supplier || !p.part) continue;
    const o = ensure(p);
    o.lastPurchase = { date: p.purchaseDate, quantity: p.quantity, unitPrice: p.unitPrice };
    o.totalPurchased += p.quantity;
  }

  for (const c of changes) {
    if (!c.supplier || !c.part) continue;
    const o = ensure(c);
    if (c.effectiveDate <= at) {
      o.previousPrice = o.currentPrice;
      o.currentPrice = c.newPrice;
      o.currentSince = c.effectiveDate;
    } else if (!o.upcoming) {
      o.upcoming = { price: c.newPrice, effectiveDate: c.effectiveDate, note: c.note };
    }
  }

  return [...offers.values()].map((o) => {
    if (o.currentPrice === null && o.lastPurchase) {
      o.currentPrice = o.lastPurchase.unitPrice;
      o.currentSince = o.lastPurchase.date;
    }
    const base = o.previousPrice ?? o.lastPurchase?.unitPrice ?? null;
    o.changePercent = base && o.currentPrice !== null && base !== o.currentPrice
      ? round2(((o.currentPrice - base) / base) * 100)
      : 0;
    if (o.upcoming && o.currentPrice) {
      o.upcoming.changePercent = round2(((o.upcoming.price - o.currentPrice) / o.currentPrice) * 100);
    }
    return o;
  });
}
