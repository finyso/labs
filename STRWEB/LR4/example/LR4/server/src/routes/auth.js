import { Router } from 'express';
import passport from '../config/passport.js';
import env from '../config/env.js';
import User from '../models/User.js';
import { asyncHandler, HttpError } from '../middleware/errors.js';
import { USERNAME_RE, USERNAME_HINT, EMAIL_RE, PASSWORD_RE, PASSWORD_HINT } from '../../../shared/rules.js';

const router = Router();

const login = (req, user) =>
  new Promise((resolve, reject) => {
    req.login(user, (err) => (err ? reject(err) : resolve()));
  });

router.get('/me', (req, res) => {
  res.json({ user: req.user ? req.user.toPublic() : null });
});

router.get('/providers', (req, res) => {
  res.json({ local: true, google: env.googleEnabled });
});

router.post(
  '/register',
  asyncHandler(async (req, res) => {
    const { username = '', email = '', password = '', password2, displayName = '' } = req.body || {};
    const errors = {};
    if (!USERNAME_RE.test(username.trim())) errors.username = USERNAME_HINT;
    if (email && !EMAIL_RE.test(email.trim())) errors.email = 'Некорректный e-mail';
    if (!PASSWORD_RE.test(password)) errors.password = PASSWORD_HINT;
    if (password2 !== undefined && password2 !== password) errors.password2 = 'Пароли не совпадают';
    if (displayName.length > 80) errors.displayName = 'Имя не длиннее 80 символов';
    if (Object.keys(errors).length) throw new HttpError(400, 'Ошибка валидации', errors);

    const user = new User({
      username: username.trim(),
      email: email.trim() || undefined,
      displayName: displayName.trim() || undefined,
      provider: 'local',
    });
    await user.setPassword(password);
    await user.save();
    await login(req, user);
    res.status(201).json({ user: user.toPublic() });
  }),
);

router.post('/login', (req, res, next) => {
  const { username, password } = req.body || {};
  const errors = {};
  if (!username?.trim()) errors.username = 'Введите логин';
  if (!password) errors.password = 'Введите пароль';
  if (Object.keys(errors).length) return res.status(400).json({ message: 'Ошибка валидации', errors });

  return passport.authenticate('local', (err, user, info) => {
    if (err) return next(err);
    if (!user) return res.status(401).json({ message: info?.message || 'Неверный логин или пароль' });
    return req.login(user, (loginErr) => {
      if (loginErr) return next(loginErr);
      return res.json({ user: user.toPublic() });
    });
  })(req, res, next);
});

router.post('/logout', (req, res, next) => {
  req.logout((err) => {
    if (err) return next(err);
    return req.session.destroy(() => {
      res.clearCookie('autoparts.sid');
      res.json({ ok: true });
    });
  });
});

router.get('/google', (req, res, next) => {
  if (!env.googleEnabled) {
    return res.redirect(`${env.clientUrl}/login?error=google_disabled`);
  }
  return passport.authenticate('google', { scope: ['profile', 'email'], prompt: 'select_account' })(req, res, next);
});

router.get('/google/callback', (req, res, next) => {
  if (!env.googleEnabled) return res.redirect(`${env.clientUrl}/login?error=google_disabled`);
  return passport.authenticate('google', {
    failureRedirect: `${env.clientUrl}/login?error=google_failed`,
    successRedirect: `${env.clientUrl}/?login=google`,
  })(req, res, next);
});

export default router;
