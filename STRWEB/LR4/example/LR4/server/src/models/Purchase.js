import mongoose from 'mongoose';
import { PRICE_MIN, PRICE_MAX, QUANTITY_MAX } from '../../../shared/rules.js';

// Факт покупки деталей у поставщика: обязательны дата покупки и количество.
const purchaseSchema = new mongoose.Schema(
  {
    supplier: { type: mongoose.Schema.Types.ObjectId, ref: 'Supplier', required: [true, 'Выберите поставщика'] },
    part: { type: mongoose.Schema.Types.ObjectId, ref: 'Part', required: [true, 'Выберите деталь'] },
    purchaseDate: {
      type: Date,
      required: [true, 'Укажите дату покупки'],
      min: [new Date('2000-01-01'), 'Дата покупки не раньше 2000 года'],
      validate: {
        validator: (v) => v.getTime() <= Date.now() + 24 * 3600 * 1000,
        message: 'Дата покупки не может быть в будущем',
      },
    },
    quantity: {
      type: Number,
      required: [true, 'Укажите количество'],
      min: [1, 'Количество не меньше 1'],
      max: [QUANTITY_MAX, `Количество не больше ${QUANTITY_MAX}`],
      validate: { validator: Number.isInteger, message: 'Количество — целое число' },
    },
    unitPrice: {
      type: Number,
      required: [true, 'Укажите закупочную цену'],
      min: [PRICE_MIN, `Цена не меньше ${PRICE_MIN}`],
      max: [PRICE_MAX, `Цена не больше ${PRICE_MAX}`],
    },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true, toJSON: { virtuals: true } },
);

purchaseSchema.virtual('total').get(function total() {
  return Math.round(this.quantity * this.unitPrice * 100) / 100;
});

export default mongoose.model('Purchase', purchaseSchema);
