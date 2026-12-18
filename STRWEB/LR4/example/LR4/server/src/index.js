import mongoose from 'mongoose';
import env from './config/env.js';
import { createApp } from './app.js';

async function main() {
  await mongoose.connect(env.mongoUri);
  console.log(`MongoDB: ${env.mongoUri}`);
  const app = createApp();
  app.listen(env.port, () => {
    console.log(`API АвтоМагазин: http://localhost:${env.port}/api`);
    console.log(`Google OAuth: ${env.googleEnabled ? 'включён' : 'выключен (нет GOOGLE_CLIENT_ID/SECRET)'}`);
    console.log(`Clarifai: ${env.clarifai.pat ? 'ключ задан' : 'демо-режим'}; OpenAI: ${env.openai.apiKey ? 'ключ задан' : 'демо-режим'}`);
  });
}

main().catch((err) => {
  console.error('Не удалось запустить сервер:', err.message);
  process.exit(1);
});
