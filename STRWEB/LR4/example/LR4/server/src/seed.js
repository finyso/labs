// Заполнение MongoDB демонстрационными данными: `npm run seed` (из папки server).
// Скрипт идемпотентный: очищает коллекции предметной области и создаёт их заново.
import mongoose from 'mongoose';
import env from './config/env.js';
import User from './models/User.js';
import Supplier from './models/Supplier.js';
import Part from './models/Part.js';
import Purchase from './models/Purchase.js';
import PriceChange from './models/PriceChange.js';
import Order from './models/Order.js';

const DAY = 24 * 3600 * 1000;
const daysAgo = (n) => new Date(Date.now() - n * DAY);
const daysAhead = (n) => new Date(Date.now() + n * DAY);

const USERS = [
  { username: 'admin', password: 'admin123', displayName: 'Администратор', email: 'admin@autoparts.local' },
  { username: 'manager', password: 'manager123', displayName: 'Иван Петров', email: 'manager@autoparts.local' },
];

const SUPPLIERS = [
  { name: 'ООО «АвтоДеталь»', address: 'г. Минск, ул. Промышленная, 10', phone: '+375 (29) 123-45-67', email: 'sales@avtodetal.by', rating: 5 },
  { name: 'ИП «Запчасти Плюс»', address: 'г. Брест, ул. Советская, 45', phone: '+375 (33) 765-43-21', email: 'info@zapplus.by', rating: 4 },
  { name: 'ОДО «ТехноМотор»', address: 'г. Гомель, пр-т Речицкий, 88', phone: '+375 (44) 555-12-34', email: 'order@technomotor.by', rating: 4 },
  { name: 'ЗАО «ЕвроПартс»', address: 'г. Гродно, ул. Врублевского, 3', phone: '+375 (25) 908-76-54', email: 'b2b@europarts.by', rating: 3 },
  { name: 'ООО «ДизельСнаб»', address: 'г. Витебск, ул. Гагарина, 120', phone: '+375 (29) 311-22-33', rating: 3 },
  { name: 'ЧУП «Могилёв-Авто»', address: 'г. Могилёв, ул. Челюскинцев, 105', phone: '+375 (44) 700-80-90', rating: 2, isActive: false },
];

const img = (slug) => `/img/parts/${slug}.svg`;

const PARTS = [
  { name: 'Масляный фильтр Bosch F 026 407 006', article: 'BSH-F026407006', price: 18.5, category: 'Фильтры', manufacturer: 'Bosch', tags: ['filter', 'oil filter', 'cylinder'], imageUrl: img('filter'), description: 'Масляный фильтр для бензиновых двигателей VAG 1.4–2.0 TSI. Высокая степень очистки, перепускной клапан.' },
  { name: 'Воздушный фильтр Mann C 30 005', article: 'MANN-C30005', price: 24.9, category: 'Фильтры', manufacturer: 'Mann-Filter', tags: ['filter', 'air filter', 'grille'], imageUrl: img('filter'), description: 'Панельный воздушный фильтр для Skoda Octavia A7, VW Golf VII.' },
  { name: 'Салонный фильтр угольный Filtron K 1111A', article: 'FLT-K1111A', price: 21.0, category: 'Фильтры', manufacturer: 'Filtron', tags: ['filter', 'cabin filter', 'carbon'], imageUrl: img('filter'), description: 'Угольный салонный фильтр, задерживает пыль, пыльцу и запахи.' },
  { name: 'Тормозные колодки передние Febi 16734', article: 'FEB-16734', price: 72.0, category: 'Тормозная система', manufacturer: 'Febi Bilstein', tags: ['brake', 'brake pad', 'disc brake'], imageUrl: img('brake'), description: 'Комплект передних дисковых колодок с датчиком износа.' },
  { name: 'Тормозной диск передний TRW DF4823', article: 'TRW-DF4823', price: 115.0, category: 'Тормозная система', manufacturer: 'TRW', tags: ['brake', 'disc', 'rotor', 'disc brake'], imageUrl: img('brake'), description: 'Вентилируемый тормозной диск 312 мм, антикоррозийное покрытие.' },
  { name: 'Тормозная жидкость ATE DOT4 1 л', article: 'ATE-DOT4-1L', price: 26.4, category: 'Масла и жидкости', manufacturer: 'ATE', tags: ['brake fluid', 'bottle', 'liquid'], imageUrl: img('fluid'), description: 'Тормозная жидкость класса DOT 4, температура кипения 260 °C.' },
  { name: 'Свеча зажигания NGK BKR6E', article: 'NGK-BKR6E', price: 9.8, category: 'Система зажигания', manufacturer: 'NGK', tags: ['spark plug', 'plug', 'ignition'], imageUrl: img('ignition'), description: 'Никелевая свеча зажигания, калильное число 6.' },
  { name: 'Свеча зажигания иридиевая Denso IK20TT', article: 'DNS-IK20TT', price: 32.5, category: 'Система зажигания', manufacturer: 'Denso', tags: ['spark plug', 'iridium', 'ignition'], imageUrl: img('ignition'), description: 'Иридиевая свеча с двойным наконечником, ресурс до 100 000 км.' },
  { name: 'Катушка зажигания Bosch 0 221 604 115', article: 'BSH-0221604115', price: 96.0, category: 'Система зажигания', manufacturer: 'Bosch', tags: ['ignition coil', 'coil', 'ignition'], imageUrl: img('ignition'), description: 'Индивидуальная катушка зажигания для двигателей Opel/Chevrolet 1.6–1.8.' },
  { name: 'Амортизатор передний газомасляный Sachs 315 874', article: 'SCH-315874', price: 154.0, category: 'Подвеска', manufacturer: 'Sachs', tags: ['shock absorber', 'suspension', 'strut'], imageUrl: img('suspension'), description: 'Передний газомасляный амортизатор для Ford Focus III.' },
  { name: 'Шаровая опора Lemförder 30405 01', article: 'LMF-3040501', price: 48.3, category: 'Подвеска', manufacturer: 'Lemförder', tags: ['ball joint', 'suspension', 'joint'], imageUrl: img('suspension'), description: 'Шаровая опора нижнего рычага, оригинальное качество.' },
  { name: 'Ремень ГРМ комплект Gates K015603XS', article: 'GTS-K015603XS', price: 189.0, category: 'Двигатель', manufacturer: 'Gates', tags: ['timing belt', 'belt', 'engine', 'pulley'], imageUrl: img('engine'), description: 'Комплект ГРМ: ремень, натяжной и обводной ролики.' },
  { name: 'Помпа водяная SKF VKPC 81230', article: 'SKF-VKPC81230', price: 132.0, category: 'Двигатель', manufacturer: 'SKF', tags: ['water pump', 'pump', 'engine'], imageUrl: img('engine'), description: 'Водяной насос системы охлаждения с прокладкой.' },
  { name: 'Моторное масло Mobil 1 ESP 5W-30 4 л', article: 'MOB-ESP5W30-4', price: 138.0, category: 'Масла и жидкости', manufacturer: 'Mobil', tags: ['motor oil', 'oil', 'bottle', 'liquid'], imageUrl: img('fluid'), description: 'Синтетическое масло, допуски VW 504.00/507.00, MB 229.51.' },
  { name: 'Аккумулятор Varta Blue Dynamic 60 Ач', article: 'VRT-D24-560408', price: 265.0, category: 'Электрика', manufacturer: 'Varta', tags: ['battery', 'accumulator', 'electric'], imageUrl: img('electric'), description: 'Аккумуляторная батарея 60 Ач, пусковой ток 540 А, обратная полярность.' },
  { name: 'Генератор Valeo 439 555', article: 'VAL-439555', price: 520.0, category: 'Электрика', manufacturer: 'Valeo', tags: ['alternator', 'generator', 'electric', 'engine'], imageUrl: img('electric'), description: 'Генератор 14 В / 140 А для Renault Megane III, Scenic III.' },
  { name: 'Щётка стеклоочистителя Bosch Aerotwin 600 мм', article: 'BSH-A863S', price: 44.0, category: 'Кузов', manufacturer: 'Bosch', tags: ['wiper', 'windshield', 'blade'], imageUrl: img('body'), description: 'Бескаркасная щётка стеклоочистителя с адаптером.' },
  { name: 'Зеркальный элемент левый Van Wezel 5894837', article: 'VWZ-5894837', price: 37.0, category: 'Кузов', manufacturer: 'Van Wezel', tags: ['mirror', 'glass', 'car'], imageUrl: img('body'), description: 'Зеркальный элемент с подогревом, асферический.' },
];

// [индекс поставщика, индекс детали, дней назад, количество, закупочная цена]
const PURCHASES = [
  [0, 0, 110, 60, 11.2], [0, 0, 40, 40, 11.9], [1, 0, 75, 30, 12.1],
  [0, 1, 90, 25, 15.4], [2, 2, 60, 30, 12.8],
  [0, 3, 100, 20, 44.0], [1, 3, 35, 15, 46.5], [3, 4, 80, 12, 71.0], [0, 4, 20, 10, 73.5],
  [2, 5, 55, 40, 15.9], [0, 6, 120, 200, 5.4], [1, 6, 30, 150, 5.9], [1, 7, 45, 60, 20.1],
  [2, 8, 70, 14, 61.0], [3, 9, 65, 8, 99.0], [3, 10, 50, 16, 29.0], [2, 11, 85, 6, 118.0],
  [4, 12, 40, 7, 84.0], [0, 13, 25, 30, 91.0], [4, 13, 10, 20, 93.5], [1, 14, 15, 9, 176.0],
  [4, 15, 95, 3, 350.0], [0, 16, 18, 35, 27.0], [3, 17, 28, 10, 22.0],
];

// Уведомления об изменении цен: [поставщик, деталь, смещение в днях (минус — прошлое), новая цена, комментарий]
const PRICE_CHANGES = [
  [0, 0, -60, 11.6, 'Повышение курса евро'],
  [0, 0, -5, 12.4, 'Индексация прайс-листа'],
  [0, 0, 14, 12.9, 'Плановое повышение с нового месяца'],
  [1, 0, -20, 11.8, 'Акция поставщика'],
  [0, 3, -30, 45.2, 'Новая партия'],
  [1, 3, 10, 44.9, 'Снижение цены при заказе от 10 шт.'],
  [0, 6, -45, 5.6, 'Индексация'],
  [1, 6, 7, 6.2, 'Рост закупочных цен у производителя'],
  [3, 4, -12, 69.5, 'Скидка на остатки'],
  [2, 11, 21, 124.0, 'Новый прайс Gates'],
  [0, 13, -3, 95.0, 'Повышение цен на масла'],
  [4, 13, 30, 97.5, 'Сезонное повышение'],
  [1, 14, -7, 181.0, 'Изменение курса'],
  [4, 15, 5, 339.0, 'Снижение цены'],
];

async function main() {
  await mongoose.connect(env.mongoUri);
  console.log(`Подключено к ${env.mongoUri}`);

  await Promise.all([Supplier.deleteMany({}), Part.deleteMany({}), Purchase.deleteMany({}), PriceChange.deleteMany({}), Order.deleteMany({})]);
  await Promise.all([Supplier.syncIndexes(), Part.syncIndexes(), Purchase.syncIndexes(), PriceChange.syncIndexes(), User.syncIndexes()]);

  const users = [];
  for (const u of USERS) {
    let user = await User.findOne({ username: u.username });
    if (!user) user = new User({ username: u.username, email: u.email, displayName: u.displayName });
    await user.setPassword(u.password);
    await user.save();
    users.push(user);
  }
  const author = users[0]._id;

  const suppliers = await Supplier.insertMany(SUPPLIERS.map((s) => ({ ...s, createdBy: author })));
  const parts = await Part.insertMany(PARTS.map((p) => ({ ...p, stock: 0, createdBy: author })));

  const purchases = PURCHASES.map(([s, p, ago, quantity, unitPrice]) => ({
    supplier: suppliers[s]._id,
    part: parts[p]._id,
    purchaseDate: daysAgo(ago),
    quantity,
    unitPrice,
    createdBy: author,
  }));
  await Purchase.insertMany(purchases);

  // Остаток на складе = сумма закупок минус условные продажи (чтобы остатки были «живыми»)
  const stockByPart = new Map();
  for (const p of purchases) stockByPart.set(p.part.toString(), (stockByPart.get(p.part.toString()) || 0) + p.quantity);
  await Promise.all(
    parts.map((part, i) => {
      const bought = stockByPart.get(part._id.toString()) || 0;
      const sold = Math.floor(bought * (0.35 + (i % 4) * 0.12));
      return Part.updateOne({ _id: part._id }, { stock: Math.max(0, bought - sold) });
    }),
  );

  await PriceChange.insertMany(
    PRICE_CHANGES.map(([s, p, offset, newPrice, note]) => ({
      supplier: suppliers[s]._id,
      part: parts[p]._id,
      effectiveDate: offset < 0 ? daysAgo(-offset) : daysAhead(offset),
      newPrice,
      note,
      createdBy: author,
    })),
  );

  console.log(`Пользователи: ${USERS.map((u) => `${u.username} / ${u.password}`).join(', ')}`);
  console.log(`Поставщики: ${suppliers.length}, детали: ${parts.length}, закупки: ${purchases.length}, изменения цен: ${PRICE_CHANGES.length}`);
  await mongoose.disconnect();
}

main().catch(async (err) => {
  console.error(err);
  await mongoose.disconnect();
  process.exit(1);
});
