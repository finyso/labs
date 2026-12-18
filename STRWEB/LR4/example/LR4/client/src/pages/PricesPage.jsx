import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useList } from '../hooks/useList.js';
import { useReferenceData } from '../hooks/useReferenceData.js';
import PriceTracker from '../components/PriceTracker.jsx';
import PurchaseForm from '../components/forms/PurchaseForm.jsx';
import PriceChangeForm from '../components/forms/PriceChangeForm.jsx';
import SearchBar from '../components/SearchBar.jsx';
import DateStamp from '../components/ui/DateStamp.jsx';
import { Loader, ErrorMessage, EmptyState, Pagination, SortHeader } from '../components/ui/Misc.jsx';
import { formatMoney, formatDate } from '../utils/format.js';

function PurchasesSection({ isAuth, refs, onChanged }) {
  const notify = useToast();
  const { query, update, toggleSort, result, loading, error, reload } = useList('/purchases', {
    sort: 'purchaseDate',
    order: 'desc',
    limit: 10,
  });
  const [editing, setEditing] = useState(null); // null | 'new' | purchase

  const handleSaved = (p, wasEditing) => {
    notify(wasEditing ? 'Закупка обновлена' : `Закупка «${p.part?.name}» добавлена, склад пополнен`, 'success');
    setEditing(null);
    reload();
    onChanged();
  };

  const handleDelete = async (p) => {
    if (!window.confirm(`Удалить закупку от ${formatDate(p.purchaseDate)}? Остаток на складе уменьшится на ${p.quantity} шт.`)) return;
    try {
      await api.del(`/purchases/${p._id}`);
      notify('Закупка удалена', 'success');
      reload();
      onChanged();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const sortProps = { sort: query.sort, order: query.order, onSort: toggleSort };

  return (
    <section className="panel" aria-labelledby="purchases-title">
      <header className="panel__head">
        <h2 id="purchases-title" className="section-title">
          Закупки у поставщиков <span className="muted">({result.total})</span>
        </h2>
        {isAuth && (
          <button type="button" className="btn btn--accent btn--small" onClick={() => setEditing(editing ? null : 'new')}>
            {editing ? 'Закрыть форму' : '+ Закупка'}
          </button>
        )}
      </header>
      {editing && (
        <PurchaseForm
          key={editing === 'new' ? 'new' : editing._id}
          purchase={editing === 'new' ? null : editing}
          suppliers={refs.suppliers}
          parts={refs.parts}
          onSaved={handleSaved}
          onCancel={() => setEditing(null)}
        />
      )}
      <div className="toolbar">
        <SearchBar value={query.q || ''} onSearch={(q) => update({ q })} placeholder="Деталь, артикул или поставщик…" label="Поиск закупок" />
        <label className="toolbar__field">
          С
          <input className="input" type="date" value={query.dateFrom || ''} onChange={(e) => update({ dateFrom: e.target.value })} />
        </label>
        <label className="toolbar__field">
          по
          <input className="input" type="date" value={query.dateTo || ''} onChange={(e) => update({ dateTo: e.target.value })} />
        </label>
      </div>
      <ErrorMessage error={error} onRetry={reload} />
      {loading && !result.items.length ? (
        <Loader />
      ) : result.items.length ? (
        <div className="table-wrap">
          <table className="table table--sortable">
            <thead>
              <tr>
                <SortHeader field="purchaseDate" label="Дата покупки" {...sortProps} />
                <th scope="col">Деталь</th>
                <th scope="col">Поставщик</th>
                <SortHeader field="quantity" label="Кол-во" {...sortProps} />
                <SortHeader field="unitPrice" label="Цена" {...sortProps} />
                <th scope="col" className="num">
                  Сумма
                </th>
                <SortHeader field="createdAt" label="Запись создана / изменена" {...sortProps} />
                {isAuth && <th scope="col">Действия</th>}
              </tr>
            </thead>
            <tbody>
              {result.items.map((p) => (
                <tr key={p._id}>
                  <td>{formatDate(p.purchaseDate)}</td>
                  <td>{p.part ? <Link to={`/catalog/${p.part._id}`}>{p.part.name}</Link> : '—'}</td>
                  <td>{p.supplier?.name || '—'}</td>
                  <td className="num">{p.quantity}</td>
                  <td className="num">{formatMoney(p.unitPrice)}</td>
                  <td className="num">{formatMoney(p.total)}</td>
                  <td>
                    <DateStamp date={p.createdAt} compact />
                    {p.updatedAt !== p.createdAt && <DateStamp date={p.updatedAt} label="изм." compact />}
                  </td>
                  {isAuth && (
                    <td className="table__actions">
                      <button type="button" className="btn btn--small btn--ghost" onClick={() => setEditing(p)}>
                        Изменить
                      </button>
                      <button type="button" className="btn btn--small btn--danger" onClick={() => handleDelete(p)}>
                        Удалить
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <EmptyState title="Закупок не найдено" />
      )}
      <Pagination page={result.page} pages={result.pages} onPage={(page) => update({ page })} />
    </section>
  );
}

function PriceChangesSection({ isAuth, refs, onChanged }) {
  const notify = useToast();
  const { query, update, toggleSort, result, loading, error, reload } = useList('/price-changes', {
    sort: 'effectiveDate',
    order: 'desc',
    limit: 10,
  });
  const [editing, setEditing] = useState(null);

  const handleSaved = (c, wasEditing) => {
    notify(wasEditing ? 'Изменение цены обновлено' : 'Уведомление об изменении цены сохранено', 'success');
    setEditing(null);
    reload();
    onChanged();
  };

  const handleDelete = async (c) => {
    if (!window.confirm('Удалить уведомление об изменении цены?')) return;
    try {
      await api.del(`/price-changes/${c._id}`);
      notify('Удалено', 'success');
      reload();
      onChanged();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const sortProps = { sort: query.sort, order: query.order, onSort: toggleSort };
  const now = Date.now();

  return (
    <section className="panel" aria-labelledby="changes-title">
      <header className="panel__head">
        <h2 id="changes-title" className="section-title">
          Уведомления об изменении цен <span className="muted">({result.total})</span>
        </h2>
        {isAuth && (
          <button type="button" className="btn btn--accent btn--small" onClick={() => setEditing(editing ? null : 'new')}>
            {editing ? 'Закрыть форму' : '+ Изменение цены'}
          </button>
        )}
      </header>
      {editing && (
        <PriceChangeForm
          key={editing === 'new' ? 'new' : editing._id}
          change={editing === 'new' ? null : editing}
          suppliers={refs.suppliers}
          parts={refs.parts}
          onSaved={handleSaved}
          onCancel={() => setEditing(null)}
        />
      )}
      <div className="toolbar">
        <SearchBar value={query.q || ''} onSearch={(q) => update({ q })} placeholder="Деталь, поставщик, комментарий…" label="Поиск изменений цен" />
        <select className="input" aria-label="Период" value={query.when || ''} onChange={(e) => update({ when: e.target.value })}>
          <option value="">Все</option>
          <option value="upcoming">Ожидаемые</option>
          <option value="past">Вступившие в силу</option>
        </select>
      </div>
      <ErrorMessage error={error} onRetry={reload} />
      {loading && !result.items.length ? (
        <Loader />
      ) : result.items.length ? (
        <div className="table-wrap">
          <table className="table table--sortable">
            <thead>
              <tr>
                <SortHeader field="effectiveDate" label="Дата вступления" {...sortProps} />
                <th scope="col">Деталь</th>
                <th scope="col">Поставщик</th>
                <SortHeader field="newPrice" label="Новая цена" {...sortProps} />
                <th scope="col">Комментарий</th>
                <SortHeader field="createdAt" label="Добавлено" {...sortProps} />
                {isAuth && <th scope="col">Действия</th>}
              </tr>
            </thead>
            <tbody>
              {result.items.map((c) => (
                <tr key={c._id} className={new Date(c.effectiveDate).getTime() > now ? 'row--future' : ''}>
                  <td>{formatDate(c.effectiveDate)}</td>
                  <td>{c.part ? <Link to={`/catalog/${c.part._id}`}>{c.part.name}</Link> : '—'}</td>
                  <td>{c.supplier?.name || '—'}</td>
                  <td className="num">{formatMoney(c.newPrice)}</td>
                  <td>{c.note || '—'}</td>
                  <td>
                    <DateStamp date={c.createdAt} compact />
                  </td>
                  {isAuth && (
                    <td className="table__actions">
                      <button type="button" className="btn btn--small btn--ghost" onClick={() => setEditing(c)}>
                        Изменить
                      </button>
                      <button type="button" className="btn btn--small btn--danger" onClick={() => handleDelete(c)}>
                        Удалить
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <EmptyState title="Записей не найдено" />
      )}
      <Pagination page={result.page} pages={result.pages} onPage={(page) => update({ page })} />
    </section>
  );
}

export default function PricesPage() {
  const { isAuth } = useAuth();
  const notify = useToast();
  const refs = useReferenceData();
  const [trackerKey, setTrackerKey] = useState(0);

  const handlePriceChange = (changes) => {
    const first = changes[0];
    notify(
      `Цена изменилась: ${first.offer.part.name} (${first.offer.supplier.name}) ${formatMoney(first.before)} → ${formatMoney(first.after)}` +
        (changes.length > 1 ? ` и ещё ${changes.length - 1}` : ''),
      'info',
    );
  };

  // После правок закупок/цен перезагружаем трекер, чтобы текущие цены пересчитались
  const refreshTracker = () => setTrackerKey((k) => k + 1);

  return (
    <>
      <h1 className="page-title">Цены и закупки</h1>
      <PriceTracker key={trackerKey} onPriceChange={handlePriceChange} />
      <PurchasesSection isAuth={isAuth} refs={refs} onChanged={refreshTracker} />
      <PriceChangesSection isAuth={isAuth} refs={refs} onChanged={refreshTracker} />
    </>
  );
}
