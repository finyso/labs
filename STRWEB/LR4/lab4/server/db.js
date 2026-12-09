import 'dotenv/config';
import mongoose from 'mongoose';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export async function connectDatabase() {
    let memory;
    let uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/sweet_life_lr4';
    if (process.env.MONGO_AUTO !== 'false') {
        const { MongoMemoryServer } = await import('mongodb-memory-server');
        const dbPath = path.join(root, '.data');
        await mkdir(dbPath, { recursive: true });
        memory = await MongoMemoryServer.create({ instance: { dbPath, storageEngine: 'wiredTiger', dbName: 'sweet_life_lr4' } });
        uri = memory.getUri('sweet_life_lr4');
    }
    await mongoose.connect(uri);
    return { uri, memory };
}
