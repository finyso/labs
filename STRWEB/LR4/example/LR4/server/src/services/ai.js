import env from '../config/env.js';
import Part from '../models/Part.js';
import { escapeRegex } from './query.js';

const TIMEOUT_MS = 25_000;

/** Подбирает детали каталога по списку ключевых слов (теги, название, категория). */
export async function matchParts(keywords, limit = 6) {
  const words = [...new Set(keywords.flatMap((k) => String(k).toLowerCase().split(/[\s,.;:!?()"'«»-]+/)))]
    .filter((w) => w.length >= 3)
    .slice(0, 25);
  if (!words.length) return [];
  const rx = words.map((w) => new RegExp(escapeRegex(w), 'i'));
  const candidates = await Part.find({
    $or: [{ tags: { $in: rx } }, { name: { $in: rx } }, { category: { $in: rx } }, { manufacturer: { $in: rx } }],
  })
    .limit(50)
    .lean();

  const score = (p) => {
    const hay = [p.name, p.category, p.manufacturer, ...(p.tags || [])].join(' ').toLowerCase();
    return words.reduce((s, w) => s + (hay.includes(w) ? 1 : 0), 0);
  };
  return candidates
    .map((p) => ({ ...p, score: score(p) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

/** Clarifai: распознавание детали по фото (general-image-recognition). */
export async function recognizeImage(buffer, originalName = '') {
  if (!env.clarifai.pat) {
    // Без ключа честно сообщаем о демо-режиме: подбор идёт по имени файла, а не по изображению
    const words = originalName.replace(/\.[a-z0-9]+$/i, '').split(/[_\s.-]+/);
    return {
      mode: 'demo',
      notice: 'CLARIFAI_PAT не задан в server/.env — демо-режим: подбор выполнен по имени файла, а не по изображению.',
      concepts: [],
      matches: await matchParts(words),
    };
  }

  const res = await fetch(env.clarifai.modelUrl, {
    method: 'POST',
    headers: { Authorization: `Key ${env.clarifai.pat}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ inputs: [{ data: { image: { base64: buffer.toString('base64') } } }] }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data?.status?.code !== 10000) {
    const reason = data?.status?.details || data?.status?.description || `HTTP ${res.status}`;
    const err = new Error(`Clarifai: ${reason}`);
    err.status = 502;
    throw err;
  }
  const concepts = (data.outputs?.[0]?.data?.concepts || [])
    .slice(0, 12)
    .map((c) => ({ name: c.name, value: Math.round(c.value * 1000) / 1000 }));
  return { mode: 'clarifai', concepts, matches: await matchParts(concepts.map((c) => c.name)) };
}

function catalogContext(parts) {
  return parts
    .map((p) => `- ${p.name} | арт. ${p.article} | ${p.category} | ${p.manufacturer || '—'} | ${p.price} BYN | в наличии: ${Math.max(0, p.stock - p.reserved)}`)
    .join('\n');
}

/** OpenAI: чат-помощник по подбору запчастей с контекстом из каталога магазина. */
export async function chatAssistant(messages) {
  const lastUser = [...messages].reverse().find((m) => m.role === 'user')?.content || '';
  const suggestions = await matchParts([lastUser]);

  if (!env.openai.apiKey) {
    const reply = suggestions.length
      ? `Демо-режим (OPENAI_API_KEY не задан). По вашему запросу в каталоге нашлось:\n${suggestions
          .map((p) => `• ${p.name} (арт. ${p.article}) — ${p.price} BYN`)
          .join('\n')}\nУточните марку, модель и год автомобиля — так подбор будет точнее.`
      : 'Демо-режим (OPENAI_API_KEY не задан). В каталоге не нашлось совпадений — попробуйте указать тип детали: «колодки», «фильтр», «свеча», «амортизатор».';
    return { mode: 'demo', reply, suggestions };
  }

  const catalog = await Part.find().sort({ name: 1 }).limit(60).lean();
  const system = [
    'Ты — консультант интернет-магазина автозапчастей «АвтоМагазин». Отвечай по-русски, кратко и по делу.',
    'Помогай подобрать запчасти: уточняй марку, модель, год и двигатель автомобиля, если их нет.',
    'Рекомендуй в первую очередь детали из каталога магазина (указывай артикул и цену). Не выдумывай артикулы.',
    'Каталог магазина:',
    catalogContext(catalog),
  ].join('\n');

  const res = await fetch(env.openai.url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.openai.apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: env.openai.model,
      temperature: 0.3,
      max_tokens: 600,
      messages: [{ role: 'system', content: system }, ...messages],
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(`OpenAI: ${data?.error?.message || `HTTP ${res.status}`}`);
    err.status = 502;
    throw err;
  }
  return { mode: 'openai', reply: data.choices?.[0]?.message?.content?.trim() || '', suggestions };
}
