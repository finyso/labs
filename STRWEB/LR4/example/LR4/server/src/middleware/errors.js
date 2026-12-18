import mongoose from 'mongoose';
import multer from 'multer';

// Express 4 не ловит ошибки async-обработчиков сам — оборачиваем
export const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

export class HttpError extends Error {
  constructor(status, message, errors) {
    super(message);
    this.status = status;
    this.errors = errors;
  }
}

const DUPLICATE_LABELS = {
  username: 'Такой логин уже занят',
  email: 'Такой e-mail уже зарегистрирован',
  article: 'Деталь с таким артикулом уже есть',
  name: 'Запись с таким названием уже есть',
};

export function notFound(req, res) {
  res.status(404).json({ message: `Маршрут ${req.method} ${req.originalUrl} не найден` });
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, _next) {
  if (err instanceof HttpError) {
    return res.status(err.status).json({ message: err.message, errors: err.errors });
  }
  if (err instanceof mongoose.Error.ValidationError) {
    const errors = Object.fromEntries(Object.entries(err.errors).map(([k, v]) => [k, v.message]));
    return res.status(400).json({ message: 'Ошибка валидации', errors });
  }
  if (err instanceof mongoose.Error.CastError) {
    return res.status(400).json({ message: `Некорректное значение поля «${err.path}»`, errors: { [err.path]: 'Некорректное значение' } });
  }
  if (err?.code === 11000) {
    const field = Object.keys(err.keyPattern || err.keyValue || {})[0] || 'field';
    const message = DUPLICATE_LABELS[field] || 'Такая запись уже существует';
    return res.status(409).json({ message, errors: { [field]: message } });
  }
  if (err instanceof multer.MulterError) {
    const message = err.code === 'LIMIT_FILE_SIZE' ? 'Файл слишком большой (максимум 5 МБ)' : err.message;
    return res.status(400).json({ message, errors: { image: message } });
  }
  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({ message: 'Некорректный JSON' });
  }
  console.error(err);
  return res.status(500).json({ message: 'Внутренняя ошибка сервера' });
}
