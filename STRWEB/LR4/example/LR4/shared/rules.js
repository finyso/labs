// Общие правила валидации: одни и те же ограничения проверяются
// на клиенте (формы React) и на сервере (валидаторы Mongoose).

export const PHONE_RE = /^\+375 \((25|29|33|44)\) \d{3}-\d{2}-\d{2}$/;
export const PHONE_HINT = 'Формат: +375 (XX) XXX-XX-XX, код 25/29/33/44';

export const ARTICLE_RE = /^[A-Z0-9][A-Z0-9-]{2,18}[A-Z0-9]$/;
export const ARTICLE_HINT = 'Артикул: 4–20 символов, латинские заглавные буквы, цифры и дефис';

export const USERNAME_RE = /^[a-zA-Z0-9_.-]{3,30}$/;
export const USERNAME_HINT = 'Логин: 3–30 символов, латиница, цифры, «_», «.», «-»';

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export const PASSWORD_MIN = 8;
export const PASSWORD_RE = /^(?=.*[A-Za-z])(?=.*\d).{8,72}$/;
export const PASSWORD_HINT = 'Пароль: 8–72 символа, минимум одна буква и одна цифра';

export const CATEGORIES = [
  'Фильтры',
  'Тормозная система',
  'Система зажигания',
  'Подвеска',
  'Двигатель',
  'Масла и жидкости',
  'Электрика',
  'Кузов',
];

export const PRICE_MIN = 0.01;
export const PRICE_MAX = 1_000_000;
export const QUANTITY_MAX = 100_000;

export const LIMITS = {
  partName: [2, 120],
  supplierName: [2, 100],
  address: [5, 200],
  description: 2000,
  note: 300,
  tags: 10,
};

// Поля, по которым разрешена сортировка (белый список — защита от произвольных запросов)
export const PART_SORT_FIELDS = ['name', 'article', 'price', 'stock', 'createdAt', 'updatedAt'];
export const SUPPLIER_SORT_FIELDS = ['name', 'rating', 'createdAt', 'updatedAt'];
export const PURCHASE_SORT_FIELDS = ['purchaseDate', 'quantity', 'unitPrice', 'createdAt'];
export const PRICE_CHANGE_SORT_FIELDS = ['effectiveDate', 'newPrice', 'createdAt'];

export const ORDER_STATUSES = ['checked', 'reserved', 'notified', 'cancelled'];

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
