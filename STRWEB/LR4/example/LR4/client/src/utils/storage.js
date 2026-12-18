// localStorage может быть недоступен (приватный режим, запрет cookie) — не роняем приложение
const PREFIX = 'autoparts:';

export const storage = {
  get(key, fallback = null) {
    try {
      const raw = localStorage.getItem(PREFIX + key);
      return raw === null ? fallback : JSON.parse(raw);
    } catch {
      return fallback;
    }
  },
  set(key, value) {
    try {
      localStorage.setItem(PREFIX + key, JSON.stringify(value));
    } catch {
      /* хранилище недоступно — состояние живёт только в памяти */
    }
  },
  remove(key) {
    try {
      localStorage.removeItem(PREFIX + key);
    } catch {
      /* см. выше */
    }
  },
};
