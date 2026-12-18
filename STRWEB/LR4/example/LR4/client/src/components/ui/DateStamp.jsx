import { formatLocal, formatUtc, USER_TZ } from '../../utils/format.js';

// Дата в часовом поясе пользователя и в UTC (требование ЛР4 для дат добавления/изменения)
const DateStamp = ({ date, label = '', compact = false }) => {
  if (!date) return <span className="date-stamp date-stamp--empty">—</span>;
  const iso = new Date(date).toISOString();
  return (
    <span className={`date-stamp ${compact ? 'date-stamp--compact' : ''}`}>
      {label && <span className="date-stamp__label">{label}</span>}
      <time className="date-stamp__local" dateTime={iso} title={`Часовой пояс: ${USER_TZ}`}>
        {formatLocal(date)}
      </time>
      <span className="date-stamp__utc">{formatUtc(date)}</span>
    </span>
  );
};

export default DateStamp;
