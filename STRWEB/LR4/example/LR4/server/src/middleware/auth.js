// Изменяющие запросы (POST/PUT/DELETE) и платные AI-вызовы доступны только авторизованным.
export function requireAuth(req, res, next) {
  if (req.isAuthenticated && req.isAuthenticated()) return next();
  return res.status(401).json({ message: 'Требуется авторизация' });
}

// Для смешанных роутеров: чтение — всем, запись — только авторизованным
export function readPublicWriteAuth(req, res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  return requireAuth(req, res, next);
}
