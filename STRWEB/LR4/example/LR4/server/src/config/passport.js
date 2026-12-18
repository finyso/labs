import passport from 'passport';
import { Strategy as LocalStrategy } from 'passport-local';
import { Strategy as GoogleStrategy } from 'passport-google-oauth20';
import User from '../models/User.js';
import env from './env.js';

passport.serializeUser((user, done) => done(null, user.id));

passport.deserializeUser(async (id, done) => {
  try {
    const user = await User.findById(id);
    done(null, user || false);
  } catch (err) {
    done(err);
  }
});

passport.use(
  new LocalStrategy(async (username, password, done) => {
    try {
      const user = await User.findOne({ username: username.trim() }).select('+passwordHash');
      if (!user || !(await user.checkPassword(password))) {
        return done(null, false, { message: 'Неверный логин или пароль' });
      }
      return done(null, user);
    } catch (err) {
      return done(err);
    }
  }),
);

// Вход через Google включается только если в .env заданы ключи OAuth-клиента
if (env.googleEnabled) {
  passport.use(
    new GoogleStrategy(
      {
        clientID: env.google.clientId,
        clientSecret: env.google.clientSecret,
        callbackURL: env.google.callbackUrl,
      },
      async (_accessToken, _refreshToken, profile, done) => {
        try {
          const email = profile.emails?.[0]?.value?.toLowerCase();
          let user = await User.findOne({ googleId: profile.id });
          if (!user && email) {
            // Привязываем Google к существующему аккаунту с тем же e-mail
            user = await User.findOne({ email });
            if (user) {
              user.googleId = profile.id;
              await user.save();
            }
          }
          if (!user) {
            const base = (email?.split('@')[0] || 'google').replace(/[^a-zA-Z0-9_.-]/g, '').slice(0, 20) || 'google';
            let username = base.length >= 3 ? base : `${base}_user`;
            while (await User.exists({ username })) {
              username = `${base}_${Math.floor(Math.random() * 10000)}`;
            }
            user = await User.create({
              username,
              email,
              displayName: profile.displayName,
              avatarUrl: profile.photos?.[0]?.value,
              googleId: profile.id,
              provider: 'google',
            });
          }
          return done(null, user);
        } catch (err) {
          return done(err);
        }
      },
    ),
  );
}

export default passport;
