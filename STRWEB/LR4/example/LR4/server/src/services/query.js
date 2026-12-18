import mongoose from 'mongoose';

export const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export function searchRegex(q) {
  const text = String(q || '').trim().slice(0, 100);
  return text ? new RegExp(escapeRegex(text), 'i') : null;
}

// Сортировка только по разрешённым полям: ?sort=price&order=desc
export function parseSort(query, allowed, fallback) {
  const field = allowed.includes(query.sort) ? query.sort : fallback;
  const dir = query.order === 'desc' ? -1 : 1;
  return { [field]: dir, _id: 1 };
}

export function parsePaging(query, defLimit = 12) {
  const limit = Math.min(Math.max(parseInt(query.limit, 10) || defLimit, 1), 100);
  const page = Math.max(parseInt(query.page, 10) || 1, 1);
  return { limit, page, skip: (page - 1) * limit };
}

export function parseNumber(v) {
  if (v === undefined || v === '') return undefined;
  const n = Number(v);
  return Number.isFinite(n) ? n : undefined;
}

export function parseDate(v) {
  if (!v) return undefined;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? undefined : d;
}

export const isObjectId = (v) => mongoose.isValidObjectId(v);

// Оставляет в теле запроса только разрешённые поля (защита от подмены createdBy, stock и т.п.)
export function pick(obj, fields) {
  return Object.fromEntries(fields.filter((f) => obj?.[f] !== undefined).map((f) => [f, obj[f]]));
}
