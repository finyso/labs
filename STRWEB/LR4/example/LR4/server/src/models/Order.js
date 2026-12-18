import mongoose from 'mongoose';
import { ORDER_STATUSES, QUANTITY_MAX } from '../../../shared/rules.js';

const orderItemSchema = new mongoose.Schema(
  {
    part: { type: mongoose.Schema.Types.ObjectId, ref: 'Part', required: true },
    quantity: {
      type: Number,
      required: true,
      min: [1, 'Количество не меньше 1'],
      max: [QUANTITY_MAX, `Количество не больше ${QUANTITY_MAX}`],
      validate: { validator: Number.isInteger, message: 'Количество — целое число' },
    },
    price: { type: Number, required: true, min: 0 },
  },
  { _id: false },
);

const notificationSchema = new mongoose.Schema(
  {
    supplier: { type: mongoose.Schema.Types.ObjectId, ref: 'Supplier', required: true },
    message: { type: String, required: true, maxlength: 1000 },
    sentAt: { type: Date, default: Date.now },
  },
  { _id: false },
);

// Заказ проходит цепочку: проверка наличия → резервирование → уведомление поставщику
const orderSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    items: {
      type: [orderItemSchema],
      validate: { validator: (v) => v.length > 0 && v.length <= 50, message: 'В заказе от 1 до 50 позиций' },
    },
    total: { type: Number, required: true, min: 0 },
    status: { type: String, enum: ORDER_STATUSES, default: 'reserved' },
    notifications: [notificationSchema],
  },
  { timestamps: true },
);

export default mongoose.model('Order', orderSchema);
