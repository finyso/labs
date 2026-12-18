// Интеграционные тесты API: `npm test` (нужен запущенный MongoDB, используется отдельная БД *_test).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';

process.env.NODE_ENV = 'test';
process.env.MONGO_URI = process.env.MONGO_URI_TEST || 'mongodb://127.0.0.1:27017/autoparts_lr4_test';
process.env.CLARIFAI_PAT = '';
process.env.OPENAI_API_KEY = '';

const { default: mongoose } = await import('mongoose');
const { default: request } = await import('supertest');
const { createApp } = await import('../src/app.js');
const { default: Supplier } = await import('../src/models/Supplier.js');
const { default: Part } = await import('../src/models/Part.js');
const { default: Purchase } = await import('../src/models/Purchase.js');
const { default: PriceChange } = await import('../src/models/PriceChange.js');

const app = createApp();
const DAY = 24 * 3600 * 1000;
let agent;
let supplier;
let part;

before(async () => {
  await mongoose.connect(process.env.MONGO_URI);
  await mongoose.connection.dropDatabase();
  await Promise.all(mongoose.modelNames().map((m) => mongoose.model(m).syncIndexes()));
  supplier = await Supplier.create({ name: 'ООО Тест', address: 'г. Минск, ул. Тестовая, 1', phone: '+375 (29) 111-22-33' });
  part = await Part.create({
    name: 'Тормозные колодки Test',
    article: 'TST-0001',
    price: 50,
    category: 'Тормозная система',
    stock: 5,
    tags: ['brake', 'brake pad'],
  });
  agent = request.agent(app);
});

after(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

test('анонимный пользователь может читать каталог, но не изменять его', async () => {
  const list = await request(app).get('/api/parts').expect(200);
  assert.equal(list.body.total, 1);
  await request(app).get(`/api/parts/${part.id}`).expect(200);
  await request(app).post('/api/parts').send({}).expect(401);
  await request(app).put(`/api/parts/${part.id}`).send({ price: 1 }).expect(401);
  await request(app).delete(`/api/parts/${part.id}`).expect(401);
  await request(app).post('/api/orders/check').send({ items: [] }).expect(401);
  await request(app).post('/api/ai/chat').send({ messages: [] }).expect(401);
});

test('регистрация валидирует данные на сервере', async () => {
  const res = await request(app).post('/api/auth/register').send({ username: 'a', password: '123' }).expect(400);
  assert.ok(res.body.errors.username);
  assert.ok(res.body.errors.password);
});

test('регистрация и вход по логину/паролю', async () => {
  const reg = await agent.post('/api/auth/register').send({ username: 'tester', password: 'secret123', password2: 'secret123' }).expect(201);
  assert.equal(reg.body.user.username, 'tester');
  const me = await agent.get('/api/auth/me').expect(200);
  assert.equal(me.body.user.username, 'tester');
  await request(app).post('/api/auth/login').send({ username: 'tester', password: 'wrong999' }).expect(401);
  await request(app).post('/api/auth/login').send({ username: 'tester', password: 'secret123' }).expect(200);
  await request(app).post('/api/auth/register').send({ username: 'tester', password: 'secret123' }).expect(409);
});

test('CRUD детали с серверной валидацией', async () => {
  const bad = await agent.post('/api/parts').send({ name: 'X', article: 'bad article', price: -5, category: 'Нет такой' }).expect(400);
  assert.deepEqual(Object.keys(bad.body.errors).sort(), ['article', 'category', 'name', 'price']);

  const created = await agent
    .post('/api/parts')
    .send({ name: 'Свеча NGK', article: 'ngk-0002', price: 9.5, category: 'Система зажигания', tags: 'spark plug, ignition' })
    .expect(201);
  assert.equal(created.body.article, 'NGK-0002');
  assert.deepEqual(created.body.tags, ['spark plug', 'ignition']);

  await agent.post('/api/parts').send({ name: 'Дубль', article: 'NGK-0002', price: 1, category: 'Фильтры' }).expect(409);
  const updated = await agent.put(`/api/parts/${created.body._id}`).send({ price: 11 }).expect(200);
  assert.equal(updated.body.price, 11);
  assert.ok(new Date(updated.body.updatedAt) >= new Date(updated.body.createdAt));
  await agent.delete(`/api/parts/${created.body._id}`).expect(200);
  await agent.get(`/api/parts/${created.body._id}`).expect(404);
});

test('поиск (в т.ч. по кириллице без учёта регистра) и сортировка', async () => {
  await Part.create({ name: 'Фильтр масляный', article: 'TST-0003', price: 10, category: 'Фильтры' });
  const found = await request(app).get('/api/parts').query({ q: 'тормозные' }).expect(200);
  assert.equal(found.body.items.length, 1);
  const sorted = await request(app).get('/api/parts').query({ sort: 'price', order: 'desc' }).expect(200);
  assert.deepEqual(sorted.body.items.map((p) => p.price), [50, 10]);
  const asc = await request(app).get('/api/parts').query({ sort: 'price', order: 'asc' }).expect(200);
  assert.deepEqual(asc.body.items.map((p) => p.price), [10, 50]);
});

test('закупка пополняет склад, изменение цены учитывается в текущих ценах', async () => {
  const pur = await agent
    .post('/api/purchases')
    .send({ supplier: supplier.id, part: part.id, purchaseDate: new Date(Date.now() - 5 * DAY), quantity: 10, unitPrice: 30 })
    .expect(201);
  assert.equal((await Part.findById(part.id)).stock, 15);

  await agent
    .post('/api/purchases')
    .send({ supplier: supplier.id, part: part.id, purchaseDate: new Date(Date.now() + 30 * DAY), quantity: 1, unitPrice: 1 })
    .expect(400);

  await agent.post('/api/price-changes').send({ supplier: supplier.id, part: part.id, effectiveDate: new Date(Date.now() - DAY), newPrice: 33 }).expect(201);
  await agent.post('/api/price-changes').send({ supplier: supplier.id, part: part.id, effectiveDate: new Date(Date.now() + 10 * DAY), newPrice: 36 }).expect(201);

  const cur = await request(app).get('/api/price-changes/current').expect(200);
  const offer = cur.body.offers.find((o) => o.part._id === part.id);
  assert.equal(offer.currentPrice, 33);
  assert.equal(offer.changePercent, 10);
  assert.equal(offer.upcoming.price, 36);

  await agent.delete(`/api/purchases/${pur.body._id}`).expect(200);
  assert.equal((await Part.findById(part.id)).stock, 5);
  assert.equal(await Purchase.countDocuments(), 0);
  assert.equal(await PriceChange.countDocuments(), 2);
});

test('цепочка заказа: проверка наличия → резервирование → уведомление поставщику', async () => {
  await Purchase.create({ supplier: supplier.id, part: part.id, purchaseDate: new Date(), quantity: 1, unitPrice: 30 });
  const items = [{ part: part.id, quantity: 3 }];

  const check = await agent.post('/api/orders/check').send({ items }).expect(200);
  assert.equal(check.body.ok, true);

  const tooMuch = await agent.post('/api/orders/check').send({ items: [{ part: part.id, quantity: 999 }] }).expect(200);
  assert.equal(tooMuch.body.ok, false);

  const order = await agent.post('/api/orders/reserve').send({ items }).expect(201);
  assert.equal(order.body.status, 'reserved');
  assert.equal((await Part.findById(part.id)).reserved, 3);
  await agent.post('/api/orders/reserve').send({ items: [{ part: part.id, quantity: 3 }] }).expect(409);

  const notified = await agent.post(`/api/orders/${order.body._id}/notify`).expect(200);
  assert.equal(notified.body.status, 'notified');
  assert.equal(notified.body.notifications[0].supplier.name, 'ООО Тест');

  await agent.post(`/api/orders/${order.body._id}/cancel`).expect(200);
  assert.equal((await Part.findById(part.id)).reserved, 0);
});

test('AI-эндпоинты работают в демо-режиме без ключей', async () => {
  const chat = await agent.post('/api/ai/chat').send({ messages: [{ role: 'user', content: 'нужны тормозные колодки' }] }).expect(200);
  assert.equal(chat.body.mode, 'demo');
  assert.equal(chat.body.suggestions[0].article, 'TST-0001');

  const png = Buffer.from('89504e470d0a1a0a', 'hex');
  const rec = await agent.post('/api/ai/recognize').attach('image', png, { filename: 'brake_pad.png', contentType: 'image/png' }).expect(200);
  assert.equal(rec.body.mode, 'demo');
  assert.equal(rec.body.matches[0].article, 'TST-0001');

  await agent.post('/api/ai/recognize').attach('image', Buffer.from('x'), { filename: 'a.txt', contentType: 'text/plain' }).expect(400);
});

test('выгрузка каталога отдаёт Content-Length для прогресса XHR', async () => {
  const res = await request(app).get('/api/catalog/export').expect(200);
  assert.ok(Number(res.headers['content-length']) > 100);
  assert.ok(Array.isArray(res.body.parts));
});

test('выход завершает сессию', async () => {
  await agent.post('/api/auth/logout').expect(200);
  const me = await agent.get('/api/auth/me').expect(200);
  assert.equal(me.body.user, null);
  await agent.post('/api/parts').send({}).expect(401);
});
