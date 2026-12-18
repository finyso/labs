import mongoose from 'mongoose';
import { PRICE_MIN, PRICE_MAX, LIMITS } from '../../../shared/rules.js';

// Уведомление поставщика об изменении закупочной цены: с какой даты и какое новое значение.
const priceChangeSchema = new mongoose.Schema(
  {
    supplier: { type: mongoose.Schema.Types.ObjectId, ref: 'Supplier', required: [true, 'Выберите поставщика'] },
    part: { type: mongoose.Schema.Types.ObjectId, ref: 'Part', required: [true, 'Выберите деталь'] },
    effectiveDate: { type: Date, required: [true, 'Укажите дату вступления цены в силу'] },
    newPrice: {
      type: Number,
      required: [true, 'Укажите новую цену'],
      min: [PRICE_MIN, `Цена не меньше ${PRICE_MIN}`],
      max: [PRICE_MAX, `Цена не больше ${PRICE_MAX}`],
    },
    note: { type: String, trim: true, maxlength: [LIMITS.note, `Комментарий не длиннее ${LIMITS.note} символов`] },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true },
);

priceChangeSchema.index({ supplier: 1, part: 1, effectiveDate: 1 }, { unique: true });

export default mongoose.model('PriceChange', priceChangeSchema);
