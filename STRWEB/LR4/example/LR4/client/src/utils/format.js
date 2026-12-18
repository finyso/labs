export const USER_TZ = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';

const dateTimeFmt = (timeZone) =>
  new Intl.DateTimeFormat('ru-RU', {
    timeZone,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

const dateFmt = (timeZone) => new Intl.DateTimeFormat('ru-RU', { timeZone, day: '2-digit', month: '2-digit', year: 'numeric' });

const localDT = dateTimeFmt(USER_TZ);
const utcDT = dateTimeFmt('UTC');
const localD = dateFmt(USER_TZ);

export const formatLocal = (d) => (d ? localDT.format(new Date(d)) : '—');
export const formatUtc = (d) => (d ? `${utcDT.format(new Date(d))} UTC` : '—');
export const formatDate = (d) => (d ? localD.format(new Date(d)) : '—');

/** Смещение часового пояса пользователя в виде «UTC+03:00». */
export function utcOffsetLabel(date = new Date()) {
  const minutes = -date.getTimezoneOffset();
  const sign = minutes >= 0 ? '+' : '-';
  const abs = Math.abs(minutes);
  return `UTC${sign}${String(Math.floor(abs / 60)).padStart(2, '0')}:${String(abs % 60).padStart(2, '0')}`;
}

const money = new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'BYN', minimumFractionDigits: 2 });
export const formatMoney = (n) => (n === null || n === undefined ? '—' : money.format(n));

export const formatPercent = (n) => `${n > 0 ? '+' : ''}${Number(n || 0).toFixed(2)}%`;

export function formatBytes(bytes) {
  if (!bytes) return '0 Б';
  const units = ['Б', 'КБ', 'МБ', 'ГБ'];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  return `${(bytes / 1024 ** i).toFixed(i ? 1 : 0)} ${units[i]}`;
}

/** Значение для <input type="date"> в часовом поясе пользователя. */
export function toDateInput(d) {
  const date = d ? new Date(d) : new Date();
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** Дата из <input type="date"> → полдень локального дня (устойчиво к сдвигу часовых поясов). */
export const fromDateInput = (s) => (s ? new Date(`${s}T12:00:00`).toISOString() : '');

export const pluralize = (n, [one, few, many]) => {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return one;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
  return many;
};
