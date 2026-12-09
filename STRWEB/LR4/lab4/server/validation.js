import { z } from 'zod';
const name = z.string().trim().min(1).max(100);
const id = z.string().regex(/^[a-f\d]{24}$/i, 'Неверный идентификатор');
const money = z.number().finite().min(0).max(100000000);
export const authInput = z.object({ username: z.string().trim().regex(/^[\p{L}\p{N}_.@+-]{3,50}$/u), password: z.string().min(8).max(128) }).strict();
export const schemas = {
    categories: z.object({ name: name.max(80), description: z.string().max(2000).default('') }).strict(),
    ingredients: z.object({ name, unit: z.enum(['г', 'мл', 'шт']), stock: money, cost: money }).strict(),
    products: z.object({ name, category: id, price: money, cost: money, description: z.string().trim().min(1).max(3000), image: z.string().regex(/^\/(static\/images|media\/products|uploads)\/[\w.\-]+$/).optional(), weight: z.number().min(1).max(20000), available: z.boolean() }).strict(),
    recipes: z.object({ name, description: z.string().min(1).max(5000), minutes: z.number().int().min(1).max(1440), ingredients: z.array(z.object({ ingredient: id, quantity: z.number().positive().max(100000) }).strict()).min(1).max(30) }).strict()
};
export const orderInput = z.object({ customer: name, phone: z.string().regex(/^\+375 \(\d{2}\) \d{3}-\d{2}-\d{2}$/, 'Телефон: +375 (29) 123-45-67'), address: z.string().trim().min(5).max(300), deliveryAt: z.iso.datetime(), readyAt: z.iso.datetime(), items: z.array(z.object({ product: id, quantity: z.number().int().min(1).max(100) }).strict()).min(1).max(30), design: z.object({ flavor: z.enum(['Шоколад', 'Ваниль', 'Клубника']), cream: z.enum(['Крем-чиз', 'Шоколадный', 'Сливочный']), weight: z.number().min(0.5).max(10), decoration: z.string().max(200) }).strict().optional(), tasting: z.boolean().default(false) }).strict().superRefine((v, ctx) => { if (new Date(v.readyAt) <= new Date())
    ctx.addIssue({ code: 'custom', message: 'Готовность должна быть в будущем', path: ['readyAt'] }); if (new Date(v.deliveryAt) < new Date(v.readyAt))
    ctx.addIssue({ code: 'custom', message: 'Доставка должна быть после готовности', path: ['deliveryAt'] }); });
export const orderUpdate = z.object({ status: z.enum(['consultation', 'design', 'preparing', 'ready', 'delivering', 'completed', 'cancelled']).optional(), paid: z.boolean().optional(), deliveryAt: z.iso.datetime().optional(), address: z.string().trim().min(5).max(300).optional(), readyAt: z.iso.datetime().optional() }).strict();
