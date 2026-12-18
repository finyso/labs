// Клиентская валидация форм. Правила импортируются из shared/rules.js — те же, что на сервере.
import {
  PHONE_RE,
  PHONE_HINT,
  ARTICLE_RE,
  ARTICLE_HINT,
  USERNAME_RE,
  USERNAME_HINT,
  EMAIL_RE,
  PASSWORD_RE,
  PASSWORD_HINT,
  CATEGORIES,
  PRICE_MIN,
  PRICE_MAX,
  QUANTITY_MAX,
  LIMITS,
  MAX_IMAGE_BYTES,
  IMAGE_TYPES,
} from '@shared/rules.js';

const isBlank = (v) => v === undefined || v === null || String(v).trim() === '';

function checkPrice(v, label = 'Цена') {
  if (isBlank(v)) return `Укажите: ${label.toLowerCase()}`;
  const n = Number(v);
  if (!Number.isFinite(n)) return `${label} — число`;
  if (n < PRICE_MIN) return `${label} не меньше ${PRICE_MIN}`;
  if (n > PRICE_MAX) return `${label} не больше ${PRICE_MAX}`;
  return null;
}

function checkLength(v, [min, max], label) {
  const len = String(v || '').trim().length;
  if (len < min) return `${label} не короче ${min} символов`;
  if (len > max) return `${label} не длиннее ${max} символов`;
  return null;
}

const compact = (errors) => Object.fromEntries(Object.entries(errors).filter(([, v]) => v));

export function validatePart(v) {
  const tags = String(v.tags || '').split(',').map((t) => t.trim()).filter(Boolean);
  const stock = Number(v.stock);
  return compact({
    name: checkLength(v.name, LIMITS.partName, 'Название'),
    article: ARTICLE_RE.test(String(v.article || '').trim().toUpperCase()) ? null : ARTICLE_HINT,
    price: checkPrice(v.price),
    category: CATEGORIES.includes(v.category) ? null : 'Выберите категорию',
    stock: isBlank(v.stock) || (Number.isInteger(stock) && stock >= 0) ? null : 'Остаток — целое число ≥ 0',
    description: String(v.description || '').length > LIMITS.description ? `Описание не длиннее ${LIMITS.description} символов` : null,
    tags: tags.length > LIMITS.tags ? `Не больше ${LIMITS.tags} тегов` : null,
  });
}

export function validateSupplier(v) {
  const rating = Number(v.rating);
  return compact({
    name: checkLength(v.name, LIMITS.supplierName, 'Название'),
    address: checkLength(v.address, LIMITS.address, 'Адрес'),
    phone: PHONE_RE.test(String(v.phone || '').trim()) ? null : PHONE_HINT,
    email: isBlank(v.email) || EMAIL_RE.test(v.email.trim()) ? null : 'Некорректный e-mail',
    rating: Number.isFinite(rating) && rating >= 1 && rating <= 5 ? null : 'Рейтинг от 1 до 5',
  });
}

export function validatePurchase(v) {
  const qty = Number(v.quantity);
  const date = v.purchaseDate ? new Date(`${v.purchaseDate}T00:00:00`) : null;
  return compact({
    supplier: isBlank(v.supplier) ? 'Выберите поставщика' : null,
    part: isBlank(v.part) ? 'Выберите деталь' : null,
    purchaseDate: !date ? 'Укажите дату покупки' : date.getTime() > Date.now() ? 'Дата покупки не может быть в будущем' : null,
    quantity: Number.isInteger(qty) && qty >= 1 && qty <= QUANTITY_MAX ? null : `Количество — целое число от 1 до ${QUANTITY_MAX}`,
    unitPrice: checkPrice(v.unitPrice, 'Закупочная цена'),
  });
}

export function validatePriceChange(v) {
  return compact({
    supplier: isBlank(v.supplier) ? 'Выберите поставщика' : null,
    part: isBlank(v.part) ? 'Выберите деталь' : null,
    effectiveDate: isBlank(v.effectiveDate) ? 'Укажите дату вступления в силу' : null,
    newPrice: checkPrice(v.newPrice, 'Новая цена'),
    note: String(v.note || '').length > LIMITS.note ? `Комментарий не длиннее ${LIMITS.note} символов` : null,
  });
}

export function validateLogin(v) {
  return compact({
    username: isBlank(v.username) ? 'Введите логин' : null,
    password: isBlank(v.password) ? 'Введите пароль' : null,
  });
}

export function validateRegister(v) {
  return compact({
    username: USERNAME_RE.test(String(v.username || '').trim()) ? null : USERNAME_HINT,
    email: isBlank(v.email) || EMAIL_RE.test(v.email.trim()) ? null : 'Некорректный e-mail',
    password: PASSWORD_RE.test(v.password || '') ? null : PASSWORD_HINT,
    password2: v.password2 === v.password ? null : 'Пароли не совпадают',
  });
}

export function validateImage(file) {
  if (!file) return 'Выберите изображение';
  if (!IMAGE_TYPES.includes(file.type)) return 'Допустимы только JPEG, PNG или WebP';
  if (file.size > MAX_IMAGE_BYTES) return 'Файл больше 5 МБ';
  return null;
}
