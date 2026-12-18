import mongoose from 'mongoose';
import { ARTICLE_RE, ARTICLE_HINT, CATEGORIES, PRICE_MIN, PRICE_MAX, LIMITS } from '../../../shared/rules.js';

const partSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Укажите название детали'],
      trim: true,
      minlength: [LIMITS.partName[0], `Название не короче ${LIMITS.partName[0]} символов`],
      maxlength: [LIMITS.partName[1], `Название не длиннее ${LIMITS.partName[1]} символов`],
    },
    // Один и тот же артикул могут поставлять разные поставщики — поэтому артикул уникален
    // для детали, а связь с поставщиками идёт через закупки (Purchase) и уведомления о ценах (PriceChange).
    article: {
      type: String,
      required: [true, 'Укажите артикул'],
      unique: true,
      trim: true,
      uppercase: true,
      match: [ARTICLE_RE, ARTICLE_HINT],
    },
    // Базовая (постоянная) цена продажи детали
    price: {
      type: Number,
      required: [true, 'Укажите цену'],
      min: [PRICE_MIN, `Цена не меньше ${PRICE_MIN}`],
      max: [PRICE_MAX, `Цена не больше ${PRICE_MAX}`],
    },
    category: {
      type: String,
      required: [true, 'Выберите категорию'],
      enum: { values: CATEGORIES, message: 'Неизвестная категория «{VALUE}»' },
    },
    manufacturer: { type: String, trim: true, maxlength: [60, 'Производитель не длиннее 60 символов'] },
    description: {
      type: String,
      trim: true,
      maxlength: [LIMITS.description, `Описание не длиннее ${LIMITS.description} символов`],
    },
    stock: {
      type: Number,
      default: 0,
      min: [0, 'Остаток не может быть отрицательным'],
      validate: { validator: Number.isInteger, message: 'Остаток — целое число' },
    },
    reserved: {
      type: Number,
      default: 0,
      min: [0, 'Резерв не может быть отрицательным'],
      validate: { validator: Number.isInteger, message: 'Резерв — целое число' },
    },
    // Ключевые слова (англ.) — по ним результаты распознавания Clarifai сопоставляются с каталогом
    tags: {
      type: [{ type: String, trim: true, lowercase: true, maxlength: 40 }],
      validate: { validator: (v) => v.length <= LIMITS.tags, message: `Не больше ${LIMITS.tags} тегов` },
    },
    imageUrl: { type: String, trim: true, maxlength: 300 },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true, toJSON: { virtuals: true } },
);

partSchema.virtual('available').get(function available() {
  return Math.max(0, (this.stock || 0) - (this.reserved || 0));
});

partSchema.index({ name: 'text', description: 'text', manufacturer: 'text' });

export default mongoose.model('Part', partSchema);
