import express from 'express';
import session from 'express-session';
import MongoStore from 'connect-mongo';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import path from 'node:path';
import { mkdir, readFile, unlink, rename } from 'node:fs/promises';
import multer from 'multer';
import mongoose from 'mongoose';
import { OAuth2Client } from 'google-auth-library';
import { z } from 'zod';
import { root } from './db.js';
import { snapshotItem, orderTotals, financeSummary } from './domain.js';
import { User, Category, Product, Ingredient, Recipe, Order, Notification } from './models.js';
import { authInput, schemas, orderInput, orderUpdate } from './validation.js';
const models = { categories: Category, products: Product, ingredients: Ingredient, recipes: Recipe };
const fail = (status, message) => Object.assign(new Error(message), { status });
const viewUser = u => ({ id: String(u._id), username: u.username, email: u.email });
const round = n => Math.round(n * 100) / 100;
const validId = (req, res, next) => mongoose.isValidObjectId(req.params.id) ? next() : next(fail(400, 'Неверный идентификатор'));
const requireAuth = (req, res, next) => req.session.user ? next() : next(fail(401, 'Сначала войдите в аккаунт'));
const owns = (req) => ({ _id: req.params.id, owner: req.session.user.id });
export async function refreshReadyOrders(owner) {
    // The unique order index makes notification creation idempotent, including concurrent requests.
    const due = await Order.find({ owner, status: 'preparing', readyAt: { $lte: new Date() } });
    for (const order of due) {
        try {
            await Notification.updateOne({ order: order._id }, { $setOnInsert: { owner, order: order._id, message: `Ваш заказ №${String(order._id).slice(-6)} готов!` } }, { upsert: true });
        }
        catch (e) {
            if (e.code !== 11000)
                throw e;
        }
        await Order.updateOne({ _id: order._id, status: 'preparing' }, { $set: { status: 'ready' } });
    }
}
export function createApp({ mongoUrl, sessionStore, secret = process.env.SESSION_SECRET || crypto.randomBytes(48).toString('hex') } = {}) {
    const app = express();
    app.disable('x-powered-by');
    app.use(helmet({ contentSecurityPolicy: { directives: { defaultSrc: ["'self'"], scriptSrc: ["'self'", 'https://accounts.google.com'], frameSrc: ['https://accounts.google.com'], connectSrc: ["'self'", 'https://accounts.google.com'], styleSrc: ["'self'", "'unsafe-inline'", 'https://accounts.google.com'], imgSrc: ["'self'", 'data:', 'blob:'], upgradeInsecureRequests: null } }, crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' } }));
    app.use(express.json({ limit: '64kb' }));
    app.use(session({ name: 'sweet.sid', secret, resave: false, saveUninitialized: false, store: sessionStore || (mongoUrl ? MongoStore.create({ mongoUrl }) : undefined), cookie: { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', maxAge: 86400000 } }));
    app.use('/api', (req, res, next) => { res.set('Cache-Control', 'no-store'); if (!req.session.csrf)
        req.session.csrf = crypto.randomBytes(24).toString('hex'); if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method) && req.get('X-CSRF-Token') !== req.session.csrf)
        return next(fail(403, 'Недействительный CSRF-токен; обновите страницу')); next(); });
    app.use('/api', rateLimit({ windowMs: 60000, limit: 300, standardHeaders: true, legacyHeaders: false }));
    app.get('/api/config', (req, res) => res.json({ csrf: req.session.csrf, googleClientId: process.env.GOOGLE_CLIENT_ID || '', ai: { openai: !!process.env.OPENAI_API_KEY, vision: !!process.env.GOOGLE_VISION_API_KEY }, user: req.session.user || null }));
    const authLimiter = rateLimit({ windowMs: 15 * 60000, limit: 40, standardHeaders: true, legacyHeaders: false });
    app.post('/api/auth/register', authLimiter, async (req, res) => { const input = authInput.parse(req.body); const user = await User.create({ username: input.username, passwordHash: await bcrypt.hash(input.password, 12) }); await new Promise((resolve, reject) => req.session.regenerate(e => e ? reject(e) : resolve())); req.session.user = viewUser(user); req.session.csrf = crypto.randomBytes(24).toString('hex'); res.status(201).json({ user: req.session.user, csrf: req.session.csrf }); });
    app.post('/api/auth/login', authLimiter, async (req, res) => { const input = authInput.parse(req.body); const user = await User.findOne({ username: input.username }).select('+passwordHash'); if (!user?.passwordHash || !await bcrypt.compare(input.password, user.passwordHash))
        throw fail(401, 'Неверный логин или пароль'); await new Promise((resolve, reject) => req.session.regenerate(e => e ? reject(e) : resolve())); req.session.user = viewUser(user); req.session.csrf = crypto.randomBytes(24).toString('hex'); res.json({ user: req.session.user, csrf: req.session.csrf }); });
    app.post('/api/auth/google', authLimiter, async (req, res) => { if (!process.env.GOOGLE_CLIENT_ID)
        throw fail(503, 'Укажите GOOGLE_CLIENT_ID в .env'); const { credential } = z.object({ credential: z.string().min(10).max(10000) }).parse(req.body); let payload; try {
        payload = (await new OAuth2Client(process.env.GOOGLE_CLIENT_ID).verifyIdToken({ idToken: credential, audience: process.env.GOOGLE_CLIENT_ID })).getPayload();
    }
    catch {
        throw fail(401, 'Google не подтвердил токен');
    } if (!payload.email_verified)
        throw fail(401, 'Google email не подтверждён'); const user = await User.findOneAndUpdate({ googleId: payload.sub }, { $setOnInsert: { googleId: payload.sub, username: `google_${payload.sub}`, email: payload.email } }, { upsert: true, new: true, runValidators: true }); await new Promise((resolve, reject) => req.session.regenerate(e => e ? reject(e) : resolve())); req.session.user = viewUser(user); req.session.csrf = crypto.randomBytes(24).toString('hex'); res.json({ user: req.session.user, csrf: req.session.csrf }); });
    app.post('/api/auth/logout', requireAuth, (req, res, next) => req.session.destroy(e => e ? next(e) : res.clearCookie('sweet.sid').json({ ok: true })));
    for (const [resource, Model] of Object.entries(models)) {
        app.get(`/api/${resource}`, async (req, res) => { const q = String(req.query.q || '').slice(0, 100).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); const filter = q ? { name: { $regex: q, $options: 'i' } } : {}; if (resource === 'products' && req.query.category) {
            if (!mongoose.isValidObjectId(req.query.category))
                throw fail(400, 'Неверная категория');
            filter.category = req.query.category;
        } const allowed = ['name', 'price', 'createdAt', 'updatedAt', 'stock', 'minutes']; const field = allowed.includes(req.query.sort) ? req.query.sort : 'name'; let query = Model.find(filter).sort({ [field]: req.query.direction === 'desc' ? -1 : 1 }).limit(200); if (resource === 'products')
            query = query.populate('category'); if (resource === 'recipes')
            query = query.populate('ingredients.ingredient'); res.json(await query); });
        app.get(`/api/${resource}/:id`, validId, async (req, res) => { let query = Model.findById(req.params.id); if (resource === 'products')
            query = query.populate('category'); if (resource === 'recipes')
            query = query.populate('ingredients.ingredient'); const item = await query; if (!item)
            throw fail(404, 'Запись не найдена'); res.json(item); });
        async function references(data) { if (resource === 'products' && !await Category.exists({ _id: data.category }))
            throw fail(400, 'Категория не существует'); if (resource === 'recipes')
            for (const row of data.ingredients)
                if (!await Ingredient.exists({ _id: row.ingredient }))
                    throw fail(400, 'Ингредиент не существует'); }
        app.post(`/api/${resource}`, requireAuth, async (req, res) => { const data = schemas[resource].parse(req.body); await references(data); res.status(201).json(await Model.create(data)); });
        app.put(`/api/${resource}/:id`, requireAuth, validId, async (req, res) => { const data = schemas[resource].parse(req.body); await references(data); const item = await Model.findByIdAndUpdate(req.params.id, { $set: data }, { new: true, runValidators: true }); if (!item)
            throw fail(404, 'Запись не найдена'); res.json(item); });
        app.delete(`/api/${resource}/:id`, requireAuth, validId, async (req, res) => { if (resource === 'categories' && await Product.exists({ category: req.params.id }))
            throw fail(409, 'Сначала удалите или перенесите товары категории'); if (resource === 'ingredients' && await Recipe.exists({ 'ingredients.ingredient': req.params.id }))
            throw fail(409, 'Ингредиент используется в рецепте'); if (resource === 'products' && await Order.exists({ 'items.product': req.params.id }))
            throw fail(409, 'Товар используется в заказе; снимите его с продажи'); const item = await Model.findByIdAndDelete(req.params.id); if (!item)
            throw fail(404, 'Запись не найдена'); res.json({ ok: true }); });
    }
    app.post('/api/ingredients/check', requireAuth, async (req, res) => { const { recipeId, portions } = z.object({ recipeId: z.string().regex(/^[a-f\d]{24}$/i), portions: z.number().int().min(1).max(100) }).parse(req.body); const recipe = await Recipe.findById(recipeId).populate('ingredients.ingredient'); if (!recipe)
        throw fail(404, 'Рецепт не найден'); const totals = new Map(); for (const row of recipe.ingredients) {
        if (!row.ingredient)
            throw fail(409, 'Ингредиент рецепта удалён');
        const key = String(row.ingredient._id);
        const prev = totals.get(key) || { name: row.ingredient.name, unit: row.ingredient.unit, required: 0, stock: row.ingredient.stock };
        prev.required += row.quantity * portions;
        totals.set(key, prev);
    } res.json([...totals.values()].map(row => ({ ...row, enough: row.stock >= row.required }))); });
    app.post('/api/design/consult', requireAuth, async (req, res) => { const { weight } = z.object({ weight: z.number().min(0.5).max(10) }).parse(req.body); res.json({ message: `Для ${weight} кг рекомендуем ${Math.round(weight * 8)} порций. Выберите вкус, крем и украшение.`, estimatedPrice: round(weight * 65) }); });
    app.get('/api/orders', requireAuth, async (req, res) => { await refreshReadyOrders(req.session.user.id); res.json(await Order.find({ owner: req.session.user.id }).sort({ createdAt: -1 })); });
    app.post('/api/orders', requireAuth, async (req, res) => { const data = orderInput.parse(req.body); const items = []; for (const row of data.items) {
        const product = await Product.findById(row.product);
        if (!product?.available)
            throw fail(409, 'Товар недоступен');
        items.push(snapshotItem(product, row.quantity, data.design));
    } const { total, cost } = orderTotals(items); const order = await Order.create({ ...data, items, total, cost, owner: req.session.user.id, status: data.design ? 'design' : 'consultation' }); res.status(201).json(order); });
    app.patch('/api/orders/:id', requireAuth, validId, async (req, res) => { const data = orderUpdate.parse(req.body); const order = await Order.findOne(owns(req)); if (!order)
        throw fail(404, 'Заказ не найден'); const transitions = { consultation: ['design', 'cancelled'], design: ['preparing', 'cancelled'], preparing: ['ready', 'cancelled'], ready: ['delivering', 'cancelled'], delivering: ['completed', 'cancelled'], completed: [], cancelled: [] }; if (data.status && data.status !== order.status && !transitions[order.status].includes(data.status))
        throw fail(409, 'Недопустимый переход статуса'); if (data.readyAt && new Date(data.readyAt) <= new Date())
        throw fail(400, 'Готовность должна быть в будущем'); if (new Date(data.deliveryAt || order.deliveryAt) < new Date(data.readyAt || order.readyAt))
        throw fail(400, 'Доставка должна быть после готовности'); Object.assign(order, data); await order.save(); if (order.status === 'ready')
        await Notification.updateOne({ order: order._id }, { $setOnInsert: { owner: order.owner, order: order._id, message: 'Ваш индивидуальный заказ готов!' } }, { upsert: true }); res.json(order); });
    app.delete('/api/orders/:id', requireAuth, validId, async (req, res) => { const order = await Order.findOneAndDelete(owns(req)); if (!order)
        throw fail(404, 'Заказ не найден'); await Notification.deleteMany({ order: order._id }); res.json({ ok: true }); });
    app.get('/api/notifications', requireAuth, async (req, res) => { await refreshReadyOrders(req.session.user.id); res.json(await Notification.find({ owner: req.session.user.id }).sort({ createdAt: -1 })); });
    app.patch('/api/notifications/:id', requireAuth, validId, async (req, res) => { const note = await Notification.findOneAndUpdate(owns(req), { $set: { read: true } }, { new: true }); if (!note)
        throw fail(404, 'Уведомление не найдено'); res.json(note); });
    app.get('/api/finance', requireAuth, async (req, res) => { const orders = await Order.find({ owner: req.session.user.id, status: { $ne: 'cancelled' } }); res.json(financeSummary(orders)); });
    const upload = multer({ dest: path.join(root, 'uploads'), limits: { fileSize: 5 * 1024 * 1024, files: 1 }, fileFilter: (req, file, cb) => cb(null, ['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype)) });
    app.post('/api/uploads', requireAuth, async (req, res, next) => { await mkdir(path.join(root, 'uploads'), { recursive: true }); next(); }, upload.single('image'), async (req, res) => { if (!req.file)
        throw fail(400, 'Выберите JPEG, PNG или WebP до 5 МБ'); const bytes = await readFile(req.file.path); const isJpg = bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255; const isPng = bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])); const isWebp = bytes.subarray(0, 4).toString() === 'RIFF' && bytes.subarray(8, 12).toString() === 'WEBP'; if (!(isJpg || isPng || isWebp)) {
        await unlink(req.file.path);
        throw fail(400, 'Файл не является изображением');
    } const extension = isJpg ? '.jpg' : isPng ? '.png' : '.webp'; await rename(req.file.path, req.file.path + extension); res.status(201).json({ url: '/uploads/' + req.file.filename + extension }); });
    const aiLimiter = rateLimit({ windowMs: 60000, limit: 10, standardHeaders: true, legacyHeaders: false });
    app.post('/api/ai/generate', requireAuth, aiLimiter, async (req, res) => { const { prompt, mode } = z.object({ prompt: z.string().trim().min(5).max(1500), mode: z.enum(['recipe', 'description']) }).parse(req.body); if (!process.env.OPENAI_API_KEY)
        throw fail(503, 'Для генерации добавьте OPENAI_API_KEY в lab4/.env'); const response = await fetch('https://api.openai.com/v1/chat/completions', { method: 'POST', signal: AbortSignal.timeout(30000), headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ model: process.env.OPENAI_MODEL || 'gpt-4o-mini', messages: [{ role: 'system', content: `Ты кондитер. Ответь по-русски. Создай ${mode === 'recipe' ? 'рецепт с ингредиентами, количеством и шагами' : 'описание десерта для каталога'}. Укажи аллергены; не обещай медицинскую безопасность.` }, { role: 'user', content: prompt }], max_completion_tokens: 1200 }) }); if (!response.ok)
        throw fail(502, `OpenAI: ошибка ${response.status}`); const data = await response.json(); res.json({ text: data.choices?.[0]?.message?.content || 'Пустой ответ', provider: 'OpenAI' }); });
    app.post('/api/ai/recognize', requireAuth, aiLimiter, async (req, res) => { const { image } = z.object({ image: z.string().regex(/^\/uploads\/[\w-]+\.(jpg|png|webp)$/) }).parse(req.body); if (!process.env.GOOGLE_VISION_API_KEY)
        throw fail(503, 'Для распознавания добавьте GOOGLE_VISION_API_KEY в lab4/.env'); let bytes; try {
        bytes = await readFile(path.join(root, image));
    }
    catch {
        throw fail(404, 'Загруженное фото не найдено');
    } const response = await fetch(`https://vision.googleapis.com/v1/images:annotate?key=${encodeURIComponent(process.env.GOOGLE_VISION_API_KEY)}`, { method: 'POST', signal: AbortSignal.timeout(30000), headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ requests: [{ image: { content: bytes.toString('base64') }, features: [{ type: 'LABEL_DETECTION', maxResults: 10 }, { type: 'WEB_DETECTION', maxResults: 5 }] }] }) }); if (!response.ok)
        throw fail(502, `Google Vision: ошибка ${response.status}`); const data = await response.json(); if (data.responses?.[0]?.error)
        throw fail(502, 'Google Vision отклонил изображение'); res.json({ labels: data.responses?.[0]?.labelAnnotations || [], guesses: data.responses?.[0]?.webDetection?.bestGuessLabels || [], provider: 'Google Vision' }); });
    app.use('/static/images', express.static(path.resolve(root, '../static/images')));
    app.use('/media/products', express.static(path.resolve(root, '../media/products')));
    app.use('/uploads', express.static(path.join(root, 'uploads'), { setHeaders: res => res.set('X-Content-Type-Options', 'nosniff') }));
    app.use('/api', (req, res, next) => next(fail(404, 'API маршрут не найден')));
    app.use(express.static(path.join(root, 'dist')));
    app.get('/{*path}', (req, res) => res.sendFile(path.join(root, 'dist/index.html')));
    app.use((err, req, res, next) => { if (err instanceof z.ZodError)
        return res.status(400).json({ error: err.issues.map(i => `${i.path.join('.')}: ${i.message}`).join('; ') }); const status = err.status || (err.code === 11000 ? 409 : err.name === 'ValidationError' || err.name === 'CastError' || err.name === 'StrictModeError' || err instanceof multer.MulterError ? 400 : 500); if (status === 500)
        console.error(err); res.status(status).json({ error: err.code === 11000 ? 'Такая запись уже существует' : status === 500 ? 'Внутренняя ошибка сервера' : err.message }); });
    return app;
}
