import mongoose from 'mongoose';
import { PHONE_RE, PHONE_HINT, EMAIL_RE, LIMITS } from '../../../shared/rules.js';

const supplierSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Укажите название поставщика'],
      trim: true,
      unique: true,
      minlength: [LIMITS.supplierName[0], `Название не короче ${LIMITS.supplierName[0]} символов`],
      maxlength: [LIMITS.supplierName[1], `Название не длиннее ${LIMITS.supplierName[1]} символов`],
    },
    address: {
      type: String,
      required: [true, 'Укажите адрес'],
      trim: true,
      minlength: [LIMITS.address[0], `Адрес не короче ${LIMITS.address[0]} символов`],
      maxlength: [LIMITS.address[1], `Адрес не длиннее ${LIMITS.address[1]} символов`],
    },
    phone: {
      type: String,
      required: [true, 'Укажите телефон'],
      trim: true,
      match: [PHONE_RE, 'Телефон в формате +375 (XX) XXX-XX-XX'],
    },
    email: { type: String, trim: true, lowercase: true, match: [EMAIL_RE, 'Некорректный e-mail'] },
    rating: {
      type: Number,
      min: [1, 'Рейтинг от 1 до 5'],
      max: [5, 'Рейтинг от 1 до 5'],
      default: 3,
    },
    isActive: { type: Boolean, default: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true },
);

export default mongoose.model('Supplier', supplierSchema);
