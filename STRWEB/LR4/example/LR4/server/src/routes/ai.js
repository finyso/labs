import { Router } from 'express';
import multer from 'multer';
import env from '../config/env.js';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler, HttpError } from '../middleware/errors.js';
import { recognizeImage, chatAssistant } from '../services/ai.js';
import { MAX_IMAGE_BYTES, IMAGE_TYPES } from '../../../shared/rules.js';

// AI-вызовы платные — только для авторизованных пользователей
const router = Router();
router.use(requireAuth);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_IMAGE_BYTES, files: 1 },
  fileFilter: (req, file, cb) => {
    if (IMAGE_TYPES.includes(file.mimetype)) return cb(null, true);
    return cb(new HttpError(400, 'Ошибка валидации', { image: 'Допустимы только JPEG, PNG или WebP' }));
  },
});

router.get('/status', (req, res) => {
  res.json({ clarifai: Boolean(env.clarifai.pat), openai: Boolean(env.openai.apiKey), model: env.openai.model });
});

router.post(
  '/recognize',
  upload.single('image'),
  asyncHandler(async (req, res) => {
    if (!req.file) throw new HttpError(400, 'Ошибка валидации', { image: 'Загрузите изображение детали' });
    try {
      res.json(await recognizeImage(req.file.buffer, req.file.originalname));
    } catch (err) {
      throw new HttpError(err.status || 502, err.message || 'Сервис распознавания недоступен');
    }
  }),
);

router.post(
  '/chat',
  asyncHandler(async (req, res) => {
    const raw = req.body?.messages;
    if (!Array.isArray(raw) || raw.length === 0) {
      throw new HttpError(400, 'Ошибка валидации', { message: 'Введите сообщение' });
    }
    const messages = raw
      .slice(-12)
      .filter((m) => ['user', 'assistant'].includes(m?.role) && typeof m.content === 'string')
      .map((m) => ({ role: m.role, content: m.content.trim().slice(0, 2000) }))
      .filter((m) => m.content);
    if (!messages.length || messages.at(-1).role !== 'user') {
      throw new HttpError(400, 'Ошибка валидации', { message: 'Последнее сообщение должно быть от пользователя' });
    }
    try {
      res.json(await chatAssistant(messages));
    } catch (err) {
      throw new HttpError(err.status || 502, err.message || 'AI-помощник недоступен');
    }
  }),
);

export default router;
