import { Category, Ingredient, Product, Recipe } from './models.js';
import { connectDatabase } from './db.js';
import mongoose from 'mongoose';
import { pathToFileURL } from 'node:url';
export async function seed() {
    const cats = [];
    for (const name of ['Торты', 'Пирожные', 'Печенье'])
        cats.push(await Category.findOneAndUpdate({ name }, { $setOnInsert: { name, description: 'Свежие десерты ручной работы' } }, { upsert: true, new: true }));
    const ingredients = [];
    for (const [name, unit, stock, cost] of [['Мука', 'г', 50000, 0.004], ['Шоколад', 'г', 15000, 0.04], ['Сливки', 'мл', 20000, 0.012], ['Клубника', 'г', 10000, 0.02]])
        ingredients.push(await Ingredient.findOneAndUpdate({ name }, { $setOnInsert: { name, unit, stock, cost } }, { upsert: true, new: true }));
    const names = ['Шоколадный трюфель', 'Медовик', 'Красный бархат', 'Клубничный чизкейк', 'Фисташковый торт', 'Ванильное облако', 'Эклер классический', 'Шоколадный эклер', 'Макарон малина', 'Макарон фисташка', 'Брауни', 'Миндальное печенье'];
    for (let i = 0; i < names.length; i++)
        await Product.findOneAndUpdate({ name: names[i] }, { $setOnInsert: { name: names[i], category: cats[i < 6 ? 0 : i < 10 ? 1 : 2]._id, price: i < 6 ? 65 + i * 8 : 5 + i, cost: i < 6 ? 25 + i * 2 : 3 + i / 2, weight: i < 6 ? 1000 : 120, description: 'Нежный десерт из натуральных ингредиентов. Готовим вручную в нашей кондитерской. Содержит молоко, яйца, орехи и глютен.', image: '/static/images/' + (i < 6 ? 'dessert-cake.jpg' : i < 8 ? 'dessert-eclairs.jpg' : 'dessert-macarons.jpg') } }, { upsert: true, new: true });
    for (let i = 0; i < 3; i++)
        await Recipe.findOneAndUpdate({ name: ['Шоколадный бисквит', 'Крем-чиз', 'Клубничная начинка'][i] }, { $setOnInsert: { name: ['Шоколадный бисквит', 'Крем-чиз', 'Клубничная начинка'][i], description: ['Смешайте муку и растопленный шоколад. Выпекайте при 180 °C 30 минут, затем остудите.', 'Взбейте охлаждённые сливки, добавьте сливочный сыр и аккуратно перемешайте.', 'Прогрейте клубнику на слабом огне, измельчите и охладите перед сборкой.'][i], minutes: 45 + i * 15, ingredients: [{ ingredient: ingredients[i]._id, quantity: 200 }, { ingredient: ingredients[2]._id, quantity: 100 }] } }, { upsert: true, new: true });
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    const { memory } = await connectDatabase();
    await seed();
    console.log('Данные готовы: 12 десертов, 3 категории, 4 ингредиента, 3 рецепта.');
    await mongoose.disconnect();
    await memory?.stop();
}
