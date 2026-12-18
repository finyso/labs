import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import SupplierCatalog from '../components/SupplierCatalog.jsx';
import SupplierForm from '../components/forms/SupplierForm.jsx';
import DateStamp from '../components/ui/DateStamp.jsx';
import { Loader, ErrorMessage } from '../components/ui/Misc.jsx';
import { formatMoney, formatDate } from '../utils/format.js';

const describeFilter = (f) =>
  [f.q && `«${f.q}»`, f.minRating && `рейтинг от ${f.minRating}`, f.active && (f.active === 'true' ? 'активные' : 'неактивные')]
    .filter(Boolean)
    .join(', ') || 'без фильтра';

function SupplierDetails({ id, isAuth, onChanged }) {
  const notify = useToast();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setData(null);
    setError(null);
    setEditing(false);
    api
      .get(`/suppliers/${id}`)
      .then((d) => !cancelled && setData(d))
      .catch((e) => !cancelled && setError(e));
    return () => {
      cancelled = true;
    };
  }, [id]);

  if (error) return <ErrorMessage error={error} />;
  if (!data) return <Loader />;
  const { supplier, offers, purchases } = data;

  const handleDelete = async () => {
    if (!window.confirm(`Удалить поставщика «${supplier.name}» вместе с его закупками и ценами?`)) return;
    try {
      await api.del(`/suppliers/${supplier._id}`);
      notify('Поставщик удалён', 'success');
      onChanged(null);
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleSaved = (saved) => {
    notify('Данные поставщика сохранены', 'success');
    setData((d) => ({ ...d, supplier: saved }));
    setEditing(false);
    onChanged(saved);
  };

  return (
    <article className="panel supplier-details" aria-labelledby="supplier-details-title">
      <h2 id="supplier-details-title" className="section-title">
        {supplier.name}
      </h2>
      <dl className="props">
        <dt>Адрес</dt>
        <dd>{supplier.address}</dd>
        <dt>Телефон</dt>
        <dd>
          <a href={`tel:${supplier.phone.replace(/[^\d+]/g, '')}`}>{supplier.phone}</a>
        </dd>
        <dt>E-mail</dt>
        <dd>{supplier.email ? <a href={`mailto:${supplier.email}`}>{supplier.email}</a> : '—'}</dd>
        <dt>Добавлен</dt>
        <dd>
          <DateStamp date={supplier.createdAt} />
        </dd>
        <dt>Изменён</dt>
        <dd>
          <DateStamp date={supplier.updatedAt} />
        </dd>
      </dl>

      {isAuth && (
        <div className="actions">
          <button type="button" className="btn btn--small" onClick={() => setEditing((v) => !v)}>
            {editing ? 'Закрыть редактор' : 'Редактировать'}
          </button>
          <button type="button" className="btn btn--small btn--danger" onClick={handleDelete}>
            Удалить
          </button>
        </div>
      )}
      {editing && <SupplierForm supplier={supplier} onSaved={handleSaved} onCancel={() => setEditing(false)} />}

      <h3 className="subsection-title">Поставляемые детали</h3>
      {offers.length ? (
        <ul className="offer-list">
          {offers.map((o) => (
            <li key={o.part._id}>
              <Link to={`/catalog/${o.part._id}`}>{o.part.name}</Link> <span className="mono muted">{o.part.article}</span> —{' '}
              <strong>{formatMoney(o.currentPrice)}</strong>
              {o.upcoming && (
                <span className="muted">
                  {' '}
                  (с {formatDate(o.upcoming.effectiveDate)}: {formatMoney(o.upcoming.price)})
                </span>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted">Закупок у поставщика пока нет.</p>
      )}
      <h3 className="subsection-title">Последние закупки</h3>
      <ul className="timeline">
        {purchases.slice(0, 5).map((p) => (
          <li key={p._id} className="timeline__item">
            {formatDate(p.purchaseDate)} — {p.part?.name}: {p.quantity} шт. × {formatMoney(p.unitPrice)}
          </li>
        ))}
      </ul>
    </article>
  );
}

export default function SuppliersPage() {
  const { isAuth } = useAuth();
  const notify = useToast();
  const [selectedId, setSelectedId] = useState(null);
  const [filterText, setFilterText] = useState('без фильтра');
  const [refreshKey, setRefreshKey] = useState(0);
  const [showForm, setShowForm] = useState(false);

  const handleSupplierSelect = (supplier) => setSelectedId((cur) => (cur === supplier._id ? null : supplier._id));
  const handleFilter = (filters) => setFilterText(describeFilter(filters));

  const handleCreated = (s) => {
    notify(`Поставщик «${s.name}» добавлен`, 'success');
    setShowForm(false);
    setRefreshKey((k) => k + 1);
    setSelectedId(s._id);
  };

  const handleChanged = (s) => {
    setRefreshKey((k) => k + 1);
    if (!s) setSelectedId(null);
  };

  return (
    <>
      <header className="page-head">
        <h1 className="page-title">Поставщики</h1>
        {isAuth && (
          <button type="button" className="btn btn--accent" aria-expanded={showForm} onClick={() => setShowForm((v) => !v)}>
            {showForm ? 'Скрыть форму' : '+ Добавить поставщика'}
          </button>
        )}
      </header>
      {showForm && (
        <section className="panel panel--form" aria-labelledby="new-supplier-title">
          <h2 id="new-supplier-title" className="section-title">
            Новый поставщик
          </h2>
          <SupplierForm onSaved={handleCreated} onCancel={() => setShowForm(false)} />
        </section>
      )}
      <p className="muted small">Текущий фильтр: {filterText}. Нажмите на карточку, чтобы открыть подробности.</p>
      <div className={`suppliers-layout ${selectedId ? 'suppliers-layout--with-details' : ''}`}>
        <SupplierCatalog
          onSupplierSelect={handleSupplierSelect}
          onFilter={handleFilter}
          selectedId={selectedId}
          refreshKey={refreshKey}
        />
        {selectedId && <SupplierDetails id={selectedId} isAuth={isAuth} onChanged={handleChanged} />}
      </div>
    </>
  );
}
