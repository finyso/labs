import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useCart } from '../context/CartContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import PartCard from '../components/PartCard.jsx';
import PriceTracker from '../components/PriceTracker.jsx';
import CatalogDownloader from '../components/CatalogDownloader.jsx';
import { Loader, ErrorMessage } from '../components/ui/Misc.jsx';
import { formatMoney } from '../utils/format.js';

const StatTile = ({ label, value, accent = false }) => (
  <div className={`stat ${accent ? 'stat--accent' : ''}`}>
    <span className="stat__value">{value}</span>
    <span className="stat__label">{label}</span>
  </div>
);

const FEATURES = [
  { to: '/catalog', title: 'Каталог деталей', text: 'Поиск по названию и артикулу, фильтры, сортировка.' },
  { to: '/suppliers', title: 'Поставщики', text: 'Каталог поставщиков с фильтрацией и историей закупок.' },
  { to: '/prices', title: 'Цены и закупки', text: 'Изменения цен поставщиков и автообновление каждые 5 минут.' },
  { to: '/assistant', title: 'AI-подбор', text: 'Распознавание детали по фото и чат-помощник.' },
];

// Главная страница — функциональный компонент (декларативная функция) с основной логикой загрузки
export default function HomePage() {
  const { user } = useAuth();
  const { dispatch } = useCart();
  const notify = useToast();
  const [params, setParams] = useSearchParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      // Несколько независимых запросов параллельно
      const [stats, latest] = await Promise.all([
        api.get('/catalog/stats'),
        api.get('/parts', { sort: 'createdAt', order: 'desc', limit: 4 }),
      ]);
      setData({ stats, latest: latest.items });
    } catch (err) {
      setError(err);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (params.get('login') === 'google' && user) {
      notify(`Вы вошли через Google как ${user.displayName}`, 'success');
      setParams({}, { replace: true });
    }
  }, [params, user, notify, setParams]);

  const handleAddToCart = (part) => {
    dispatch({ type: 'add', part });
    notify(`«${part.name}» добавлена в корзину`, 'success');
  };

  const handlePriceChange = (changes) => notify(`Обновились цены: ${changes.length} поз.`, 'info');

  return (
    <>
      <section className="hero" aria-labelledby="hero-title">
        <div className="hero__text">
          <p className="hero__eyebrow">Запчасти для автомобилей · Работа с поставщиками</p>
          <h1 id="hero-title" className="hero__title">
            АвтоМагазин
          </h1>
          <p className="hero__lead">
            Каталог деталей с артикулами, поставщики, история закупок и уведомления об изменении цен — в одном месте.
          </p>
          <div className="actions">
            <Link to="/catalog" className="btn btn--accent">
              Перейти в каталог
            </Link>
            <Link to="/assistant" className="btn btn--ghost">
              Подобрать по фото
            </Link>
          </div>
        </div>
        <div className="hero__art" aria-hidden="true">
          <span className="gear gear--big" />
          <span className="gear gear--small" />
          <span className="gear gear--tiny" />
        </div>
      </section>

      <ErrorMessage error={error} onRetry={load} />
      {!data && !error && <Loader />}
      {data && (
        <section className="stats" aria-label="Показатели магазина">
          <StatTile label="деталей в каталоге" value={data.stats.parts} />
          <StatTile label="активных поставщиков" value={data.stats.suppliers} />
          <StatTile label="закупок" value={data.stats.purchases} />
          <StatTile label="ожидаемых изменений цен" value={data.stats.upcomingPriceChanges} accent />
          <StatTile label="стоимость склада" value={formatMoney(data.stats.stockValue)} />
        </section>
      )}

      <section className="features" aria-label="Разделы сайта">
        {FEATURES.map((f) => (
          <Link key={f.to} to={f.to} className="feature">
            <h2 className="feature__title">{f.title}</h2>
            <p className="feature__text">{f.text}</p>
          </Link>
        ))}
      </section>

      {data && (
        <section aria-labelledby="latest-title">
          <h2 id="latest-title" className="section-title">
            Новые поступления
          </h2>
          <div className="parts-grid">
            {data.latest.map((p) => (
              <PartCard key={p._id} part={p} onAddToCart={user ? handleAddToCart : null} />
            ))}
          </div>
        </section>
      )}

      <div className="home-columns">
        <PriceTracker compact title="Изменения цен" onPriceChange={handlePriceChange} />
        <CatalogDownloader />
      </div>
    </>
  );
}
