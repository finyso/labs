import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client.js';
import { useAutoRefresh } from '../hooks/useAutoRefresh.js';
import { formatMoney, formatPercent, formatDate, formatLocal } from '../utils/format.js';
import { Loader, ErrorMessage, StatusBadge, EmptyState } from './ui/Misc.jsx';

const REFRESH_MS = 5 * 60 * 1000; // автоматическое обновление цен каждые 5 минут (вариант 7)

const trendOf = (p) => (p > 0 ? 'up' : p < 0 ? 'down' : 'flat');

const VIEWS = {
  all: { label: 'Все', test: () => true },
  up: { label: 'Рост', test: (o) => o.changePercent > 0 },
  down: { label: 'Снижение', test: (o) => o.changePercent < 0 },
  upcoming: { label: 'Ожидаются', test: (o) => Boolean(o.upcoming) },
};

const PriceRow = ({ offer }) => (
  <tr>
    <td>
      <Link to={`/catalog/${offer.part._id}`}>{offer.part.name}</Link>
      <small className="muted mono"> {offer.part.article}</small>
    </td>
    <td>{offer.supplier.name}</td>
    <td className="num">
      {formatMoney(offer.currentPrice)}
      <small className="muted"> с {formatDate(offer.currentSince)}</small>
    </td>
    <td className="num">
      <StatusBadge status={trendOf(offer.changePercent)} text={formatPercent(offer.changePercent)} />
    </td>
    <td>
      {offer.upcoming ? (
        <span className="upcoming">
          {formatMoney(offer.upcoming.price)} с {formatDate(offer.upcoming.effectiveDate)}{' '}
          <StatusBadge status={trendOf(offer.upcoming.changePercent)} text={formatPercent(offer.upcoming.changePercent)} />
        </span>
      ) : (
        <span className="muted">—</span>
      )}
    </td>
  </tr>
);

/**
 * PriceTracker — функциональный компонент на стрелочной функции (вариант 7): отслеживание изменения цен.
 * Проп onPriceChange(changes) вызывается, когда при очередном обновлении цена какой-то пары
 * «поставщик — деталь» изменилась.
 */
const PriceTracker = ({ onPriceChange = () => {}, partId = '', compact = false, title = 'Отслеживание цен поставщиков' }) => {
  const [offers, setOffers] = useState([]);
  const [generatedAt, setGeneratedAt] = useState(null);
  const [view, setView] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const prevPrices = useRef(null);
  // Обработчик храним в ref, чтобы новая функция от родителя не перезапускала загрузку
  const onPriceChangeRef = useRef(onPriceChange);
  useEffect(() => {
    onPriceChangeRef.current = onPriceChange;
  }, [onPriceChange]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.get('/price-changes/current', { part: partId });
      const changes = [];
      const map = new Map();
      data.offers.forEach((o) => {
        const key = `${o.supplier._id}:${o.part._id}`;
        map.set(key, o.currentPrice);
        const before = prevPrices.current?.get(key);
        if (before !== undefined && before !== o.currentPrice) changes.push({ offer: o, before, after: o.currentPrice });
      });
      prevPrices.current = map;
      setOffers(data.offers);
      setGeneratedAt(data.generatedAt);
      if (changes.length) onPriceChangeRef.current(changes);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [partId]);

  useEffect(() => {
    load();
  }, [load]);

  const { secondsLeft, paused, togglePause, refreshNow } = useAutoRefresh('price-tracker-timer', REFRESH_MS, load);

  const visible = useMemo(() => offers.filter(VIEWS[view].test), [offers, view]);
  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const ss = String(secondsLeft % 60).padStart(2, '0');

  return (
    <section className={`price-tracker ${compact ? 'price-tracker--compact' : ''}`} aria-labelledby="price-tracker-title">
      <header className="price-tracker__head">
        <h2 id="price-tracker-title" className="section-title">
          {title}
        </h2>
        <div className="price-tracker__timer">
          <span className={`timer ${paused ? 'timer--paused' : ''}`} aria-live="off">
            {paused ? 'Автообновление на паузе' : `Обновление через ${mm}:${ss}`}
          </span>
          <button type="button" className="btn btn--small btn--ghost" onClick={togglePause}>
            {paused ? 'Возобновить' : 'Пауза'}
          </button>
          <button type="button" className="btn btn--small" onClick={refreshNow} disabled={loading}>
            Обновить сейчас
          </button>
        </div>
      </header>

      <div className="tabs" role="tablist" aria-label="Фильтр изменений цен">
        {Object.entries(VIEWS).map(([key, v]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={view === key}
            className={`tabs__tab ${view === key ? 'tabs__tab--active' : ''}`}
            onClick={() => setView(key)}
          >
            {v.label} <span className="tabs__count">{offers.filter(v.test).length}</span>
          </button>
        ))}
      </div>

      <ErrorMessage error={error} onRetry={load} />
      {loading && !offers.length ? (
        <Loader text="Загружаем цены…" />
      ) : visible.length ? (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th scope="col">Деталь</th>
                <th scope="col">Поставщик</th>
                <th scope="col" className="num">
                  Текущая цена
                </th>
                <th scope="col" className="num">
                  Изменение
                </th>
                <th scope="col">Ожидается</th>
              </tr>
            </thead>
            <tbody>
              {(compact ? visible.slice(0, 6) : visible).map((o) => (
                <PriceRow key={`${o.supplier._id}:${o.part._id}`} offer={o} />
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <EmptyState title="Нет записей для выбранного фильтра" />
      )}
      {generatedAt && <p className="muted small">Данные на {formatLocal(generatedAt)}</p>}
    </section>
  );
};

export default PriceTracker;
