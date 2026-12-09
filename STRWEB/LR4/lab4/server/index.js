import 'dotenv/config';
import mongoose from 'mongoose';
import { connectDatabase } from './db.js';
import { seed } from './seed.js';
import { createApp } from './app.js';
const { uri, memory } = await connectDatabase();
if (process.env.AUTO_SEED !== 'false')
    await seed();
const app = createApp({ mongoUrl: uri });
const server = app.listen(Number(process.env.PORT) || 3000, '127.0.0.1', () => console.log(`Сладкая жизнь · ЛР4: http://127.0.0.1:${process.env.PORT || 3000}`));
async function stop() { server.close(); await mongoose.disconnect(); await memory?.stop(); process.exit(0); }
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
