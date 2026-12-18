import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useCart } from '../context/CartContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import PartForm from '../components/forms/PartForm.jsx';
import DateStamp from '../components/ui/DateStamp.jsx';
import { Loader, ErrorMessage, StatusBadge, stockStatus } from '../components/ui/Misc.jsx';
import { formatMoney, formatDate, formatPercent } from '../utils/format.js';

const trendOf = (p) => (p > 0 ? 'up' : p < 0 ? 'down' : 'flat');

// Просмотр информации об объекте каталога (деталь) + редактирование/удаление для авторизованных
export default function PartDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { isAuth } = useAuth();
  const { dispatch } = useCart();
  const notify = useToast();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [editing, setEditing] = useState(false);
  const [qty, setQty] = useState(1);

  const load = useCallback(async () => {
    setError(null);
    try {
      setData(await api.get(`/parts/${id}`));
    } catch (err) {
      setError(err);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  if (error) {
    return (
      <>
        <h1 className="page-title">Деталь</h1>
        <ErrorMessage error={error} onRetry={error.status === 404 ? null : load} />
        <Link to="/catalog">← Вернуться в каталог</Link>
      </>
    );
  }
  if (!data) return <Loader />;

  const { part, offers, purchases, priceChanges } = data;
  const available = Math.max(0, part.stock - part.reserved);

  const handleDelete = async () => {
    if (!window.confirm(`Удалить «${part.name}»? Будут удалены и связанные закупки и изменения цен.`)) return;
    try {
      await api.del(`/parts/${part._id}`);
      notify('Деталь удалена', 'success');
      navigate('/catalog');
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleSaved = () => {
    notify('Изменения сохранены', 'success');
    setEditing(false);
    load();
  };

  const handleAddToCart = (e) => {
    e.preventDefault();
    if (!Number.isInteger(qty) || qty < 1 || qty > available) {
      notify(`Можно заказать от 1 до ${available} шт.`, 'error');
      return;
    }
    dispatch({ type: 'add', part, quantity: qty });
    notify(`«${part.name}» × ${qty} в корзине`, 'success');
  };

  return (
    <>
      <nav className="breadcrumbs" aria-label="Навигационная цепочка">
        <Link to="/catalog">Каталог</Link> / <span>{part.category}</span>
      </nav>

      <article className="part-detail">
        <div className="part-detail__media">
          <img src={part.imageUrl || '/img/parts/placeholder.svg'} alt={part.name} />
        </div>
        <div className="part-detail__info">
          <p className="part-card__article">Артикул {part.article}</p>
          <h1 className="page-title">{part.name}</h1>
          <p className="part-detail__price">{formatMoney(part.price)}</p>
          <p>
            <StatusBadge status={stockStatus(available)} text={`Доступно: ${available} шт. (на складе ${part.stock}, в резерве ${part.reserved})`} />
          </p>
          <dl className="props">
            <dt>Категория</dt>
            <dd>{part.category}</dd>
            <dt>Производитель</dt>
            <dd>{part.manufacturer || '—'}</dd>
            <dt>Теги</dt>
            <dd>{part.tags?.length ? part.tags.join(', ') : '—'}</dd>
            <dt>Добавлена</dt>
            <dd>
              <DateStamp date={part.createdAt} />
            </dd>
            <dt>Изменена</dt>
            <dd>
              <DateStamp date={part.updatedAt} />
            </dd>
          </dl>
          {part.description && <p className="part-detail__desc">{part.description}</p>}

          {isAuth ? (
            <form className="buy" onSubmit={handleAddToCart}>
              <label className="visually-hidden" htmlFor="qty">
                Количество
              </label>
              <input
                id="qty"
                className="input buy__qty"
                type="number"
                min="1"
                max={available}
                value={qty}
                onChange={(e) => setQty(Number(e.target.value))}
              />
              <button type="submit" className="btn btn--accent" disabled={available <= 0}>
                В корзину
              </button>
              <button type="button" className="btn btn--ghost" onClick={() => setEditing((v) => !v)}>
                {editing ? 'Закрыть редактор' : 'Редактировать'}
              </button>
              <button type="button" className="btn btn--danger" onClick={handleDelete}>
                Удалить
              </button>
            </form>
          ) : (
            <p className="muted">
              <Link to="/login">Войдите</Link>, чтобы заказать или изменить деталь.
            </p>
          )}
        </div>
      </article>

      {editing && (
        <section className="panel panel--form" aria-labelledby="edit-title">
          <h2 id="edit-title" className="section-title">
            Редактирование детали
          </h2>
          <PartForm part={part} onPartAdd={handleSaved} onCancel={() => setEditing(false)} />
        </section>
      )}

      <section aria-labelledby="offers-title">
        <h2 id="offers-title" className="section-title">
          Предложения поставщиков
        </h2>
        {offers.length ? (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th scope="col">Поставщик</th>
                  <th scope="col" className="num">
                    Закупочная цена
                  </th>
                  <th scope="col" className="num">
                    Изменение
                  </th>
                  <th scope="col">Ожидается</th>
                  <th scope="col" className="num">
                    Всего закуплено
                  </th>
                </tr>
              </thead>
              <tbody>
                {offers.map((o) => (
                  <tr key={o.supplier._id}>
                    <td>{o.supplier.name}</td>
                    <td className="num">{formatMoney(o.currentPrice)}</td>
                    <td className="num">
                      <StatusBadge status={trendOf(o.changePercent)} text={formatPercent(o.changePercent)} />
                    </td>
                    <td>{o.upcoming ? `${formatMoney(o.upcoming.price)} с ${formatDate(o.upcoming.effectiveDate)}` : '—'}</td>
                    <td className="num">{o.totalPurchased} шт.</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="muted">Эту деталь ещё не закупали.</p>
        )}
      </section>

      <div className="two-columns">
        <section aria-labelledby="purchases-title">
          <h2 id="purchases-title" className="section-title">
            История закупок
          </h2>
          {purchases.length ? (
            <ul className="timeline">
              {purchases.map((p) => (
                <li key={p._id} className="timeline__item">
                  <strong>{formatDate(p.purchaseDate)}</strong> — {p.supplier?.name}: {p.quantity} шт. × {formatMoney(p.unitPrice)}
                  <DateStamp date={p.createdAt} label="запись создана" compact />
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted">Закупок нет.</p>
          )}
        </section>
        <section aria-labelledby="changes-title">
          <h2 id="changes-title" className="section-title">
            Уведомления об изменении цены
          </h2>
          {priceChanges.length ? (
            <ul className="timeline">
              {priceChanges.map((c) => (
                <li key={c._id} className={`timeline__item ${new Date(c.effectiveDate) > new Date() ? 'timeline__item--future' : ''}`}>
                  <strong>{formatDate(c.effectiveDate)}</strong> — {c.supplier?.name}: {formatMoney(c.newPrice)}
                  {c.note && <span className="muted"> · {c.note}</span>}
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted">Изменений цены не заявлено.</p>
          )}
        </section>
      </div>
    </>
  );
}
