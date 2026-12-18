import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CATEGORIES } from '@shared/rules.js';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useCart } from '../context/CartContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import SearchBar from '../components/SearchBar.jsx';
import PartCard from '../components/PartCard.jsx';
import PartForm from '../components/forms/PartForm.jsx';
import { Loader, EmptyState, ErrorMessage, Pagination } from '../components/ui/Misc.jsx';
import { pluralize } from '../utils/format.js';

const SORTS = [
  ['name:asc', 'Название А→Я'],
  ['name:desc', 'Название Я→А'],
  ['price:asc', 'Сначала дешёвые'],
  ['price:desc', 'Сначала дорогие'],
  ['stock:desc', 'Больше на складе'],
  ['createdAt:desc', 'Новые'],
  ['updatedAt:desc', 'Недавно изменённые'],
];

// Каталог деталей: поиск, фильтрация, сортировка — всем; добавление — только авторизованным
export default function CatalogPage() {
  const { isAuth } = useAuth();
  const { dispatch } = useCart();
  const notify = useToast();
  const [params, setParams] = useSearchParams();
  const [result, setResult] = useState({ items: [], total: 0, pages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showForm, setShowForm] = useState(false);

  const query = useMemo(() => Object.fromEntries(params.entries()), [params]);
  const page = Number(query.page) || 1;
  const sortValue = `${query.sort || 'name'}:${query.order || 'asc'}`;

  const updateParams = useCallback(
    (patch) => {
      const next = { ...query, ...patch };
      if (!('page' in patch)) delete next.page;
      Object.keys(next).forEach((k) => (next[k] === '' || next[k] === undefined) && delete next[k]);
      setParams(next);
    },
    [query, setParams],
  );

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setResult(await api.get('/parts', { ...query, limit: 12 }));
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [query]);

  useEffect(() => {
    load();
  }, [load]);

  const handleSearch = (q) => updateParams({ q });

  const handleFilter = (e) => {
    const { name, value, type, checked } = e.target;
    updateParams({ [name]: type === 'checkbox' ? (checked ? 'true' : '') : value });
  };

  const handleSortChange = (e) => {
    const [sort, order] = e.target.value.split(':');
    updateParams({ sort, order });
  };

  const handleAddToCart = (part) => {
    dispatch({ type: 'add', part });
    notify(`«${part.name}» добавлена в корзину`, 'success');
  };

  const handlePartAdd = (part) => {
    notify(`Деталь «${part.name}» добавлена в каталог`, 'success');
    setShowForm(false);
    load();
  };

  return (
    <>
      <header className="page-head">
        <h1 className="page-title">Каталог запчастей</h1>
        {isAuth ? (
          <button type="button" className="btn btn--accent" aria-expanded={showForm} onClick={() => setShowForm((s) => !s)}>
            {showForm ? 'Скрыть форму' : '+ Добавить деталь'}
          </button>
        ) : (
          <p className="muted small">Войдите, чтобы добавлять и редактировать детали.</p>
        )}
      </header>

      {isAuth && showForm && (
        <section className="panel panel--form" aria-labelledby="new-part-title">
          <h2 id="new-part-title" className="section-title">
            Новая деталь
          </h2>
          <PartForm onPartAdd={handlePartAdd} onCancel={() => setShowForm(false)} />
        </section>
      )}

      <div className="catalog">
        <aside className="catalog__filters panel" aria-label="Фильтры каталога">
          <SearchBar value={query.q || ''} onSearch={handleSearch} placeholder="Название, артикул, бренд…" label="Поиск детали" />
          <label className="field__label" htmlFor="f-category">
            Категория
          </label>
          <select id="f-category" className="input" name="category" value={query.category || ''} onChange={handleFilter}>
            <option value="">Все категории</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <fieldset className="range">
            <legend className="field__label">Цена, BYN</legend>
            <input className="input" type="number" min="0" name="minPrice" placeholder="от" aria-label="Цена от" value={query.minPrice || ''} onChange={handleFilter} />
            <input className="input" type="number" min="0" name="maxPrice" placeholder="до" aria-label="Цена до" value={query.maxPrice || ''} onChange={handleFilter} />
          </fieldset>
          <label className="checkbox">
            <input type="checkbox" name="inStock" checked={query.inStock === 'true'} onChange={handleFilter} />
            Только в наличии
          </label>
          <label className="field__label" htmlFor="f-sort">
            Сортировка
          </label>
          <select id="f-sort" className="input" value={sortValue} onChange={handleSortChange}>
            {SORTS.map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
          <button type="button" className="btn btn--ghost btn--small" onClick={() => setParams({})}>
            Сбросить фильтры
          </button>
        </aside>

        <section className="catalog__results" aria-labelledby="results-title">
          <h2 id="results-title" className="results-count">
            Найдено {result.total} {pluralize(result.total, ['деталь', 'детали', 'деталей'])}
          </h2>
          <ErrorMessage error={error} onRetry={load} />
          {loading && !result.items.length ? (
            <Loader />
          ) : result.items.length ? (
            <div className={`parts-grid ${loading ? 'is-loading' : ''}`}>
              {result.items.map((p) => (
                <PartCard key={p._id} part={p} onAddToCart={isAuth ? handleAddToCart : null} />
              ))}
            </div>
          ) : (
            <EmptyState title="Ничего не найдено">
              <p>Попробуйте изменить запрос или сбросить фильтры.</p>
            </EmptyState>
          )}
          <Pagination page={page} pages={result.pages} onPage={(n) => updateParams({ page: String(n) })} />
        </section>
      </div>
    </>
  );
}
