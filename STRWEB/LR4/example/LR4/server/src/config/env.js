import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const here = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(here, '../../.env'), quiet: true });

const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT) || 5000,
  mongoUri: process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/autoparts_lr4',
  sessionSecret: process.env.SESSION_SECRET || 'dev-only-secret-change-me',
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  google: {
    clientId: process.env.GOOGLE_CLIENT_ID || '',
    clientSecret: process.env.GOOGLE_CLIENT_SECRET || '',
    callbackUrl: process.env.GOOGLE_CALLBACK_URL || 'http://localhost:5173/api/auth/google/callback',
  },
  clarifai: {
    pat: process.env.CLARIFAI_PAT || '',
    modelUrl:
      process.env.CLARIFAI_MODEL_URL ||
      'https://api.clarifai.com/v2/users/clarifai/apps/main/models/general-image-recognition/outputs',
  },
  openai: {
    apiKey: process.env.OPENAI_API_KEY || '',
    model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
    url: process.env.OPENAI_URL || 'https://api.openai.com/v1/chat/completions',
  },
  rateLimit: {
    windowMs: 15 * 60 * 1000,
    anonymous: Number(process.env.RATE_LIMIT_ANON) || 300,
    authenticated: Number(process.env.RATE_LIMIT_AUTH) || 3000,
  },
};

env.isTest = env.nodeEnv === 'test';
env.isProd = env.nodeEnv === 'production';
env.googleEnabled = Boolean(env.google.clientId && env.google.clientSecret);

export default env;
