import { Component } from 'react';
import { api } from '../api/client.js';
import { formatMoney, formatDate } from '../utils/format.js';
import { Loader, EmptyState, ErrorMessage, StatusBadge } from './ui/Misc.jsx';

const FILTER_DEBOUNCE_MS = 350;

const INITIAL_FILTERS = { q: '', minRating: '', active: '', sort: 'name', order: 'asc' };

/**
 * SupplierCatalog — классовый компонент (вариант 7): каталог поставщиков с фильтрацией.
 * Жизненный цикл: загрузка в componentDidMount, перезагрузка с задержкой при смене фильтров
 * в componentDidUpdate, отмена запроса и таймера в componentWillUnmount.
 * Обработчики-пропсы: onFilter(filters), onSupplierSelect(supplier).
 */
export default class SupplierCatalog extends Component {
  static defaultProps = {
    onFilter: () => {},
    onSupplierSelect: () => {},
    selectedId: null,
    refreshKey: 0,
    title: 'Поставщики',
  };

  state = {
    filters: INITIAL_FILTERS,
    items: [],
    total: 0,
    loading: true,
    error: null,
  };

  debounceId = null;

  controller = null;

  componentDidMount() {
    this.load();
  }

  componentDidUpdate(prevProps, prevState) {
    if (prevState.filters !== this.state.filters) {
      clearTimeout(this.debounceId);
      this.debounceId = setTimeout(() => {
        this.props.onFilter(this.state.filters);
        this.load();
      }, FILTER_DEBOUNCE_MS);
    }
    if (prevProps.refreshKey !== this.props.refreshKey) this.load();
  }

  componentWillUnmount() {
    clearTimeout(this.debounceId);
    this.controller?.abort();
  }

  async load() {
    this.controller?.abort();
    this.controller = new AbortController();
    this.setState({ loading: true, error: null });
    try {
      const { items, total } = await api.get('/suppliers', { ...this.state.filters, limit: 100 }, { signal: this.controller.signal });
      this.setState({ items, total, loading: false });
    } catch (error) {
      if (error.name !== 'AbortError') this.setState({ error, loading: false });
    }
  }

  // Один обработчик onChange для всех полей фильтра — имя поля берётся из атрибута name
  handleFilterChange = (e) => {
    const { name, value } = e.target;
    this.setState((s) => ({ filters: { ...s.filters, [name]: value } }));
  };

  handleSortClick = (field) => {
    this.setState((s) => ({
      filters: {
        ...s.filters,
        sort: field,
        order: s.filters.sort === field && s.filters.order === 'asc' ? 'desc' : 'asc',
      },
    }));
  };

  handleReset = () => {
    this.setState({ filters: INITIAL_FILTERS });
  };

  handleSelect = (supplier) => {
    this.props.onSupplierSelect(supplier);
  };

  handleCardKeyDown = (e, supplier) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      this.handleSelect(supplier);
    }
  };

  renderCard(s) {
    const selected = this.props.selectedId === s._id;
    return (
      <li key={s._id}>
        <article
          className={`supplier-card ${selected ? 'supplier-card--selected' : ''} ${s.isActive ? '' : 'supplier-card--inactive'}`}
          role="button"
          tabIndex={0}
          aria-pressed={selected}
          onClick={() => this.handleSelect(s)}
          onKeyDown={(e) => this.handleCardKeyDown(e, s)}
        >
          <header className="supplier-card__head">
            <h3 className="supplier-card__name">{s.name}</h3>
            <span className="rating" aria-label={`Рейтинг ${s.rating} из 5`}>
              {'★'.repeat(s.rating)}
              <span className="rating__empty">{'★'.repeat(5 - s.rating)}</span>
            </span>
          </header>
          <p className="supplier-card__line">{s.address}</p>
          <p className="supplier-card__line supplier-card__phone">{s.phone}</p>
          <dl className="supplier-card__stats">
            <div>
              <dt>Закупок</dt>
              <dd>{s.stats.purchases}</dd>
            </div>
            <div>
              <dt>Деталей</dt>
              <dd>{s.stats.partsCount}</dd>
            </div>
            <div>
              <dt>Сумма</dt>
              <dd>{formatMoney(s.stats.spent)}</dd>
            </div>
          </dl>
          <footer className="supplier-card__foot">
            <StatusBadge status={s.isActive ? 'ok' : 'out'} text={s.isActive ? 'Активен' : 'Неактивен'} />
            <span className="muted">Последняя закупка: {formatDate(s.stats.lastPurchase)}</span>
          </footer>
        </article>
      </li>
    );
  }

  render() {
    const { filters, items, total, loading, error } = this.state;
    const sortButtons = [
      ['name', 'Название'],
      ['rating', 'Рейтинг'],
      ['createdAt', 'Дата добавления'],
    ];
    return (
      <section className="supplier-catalog" aria-labelledby="supplier-catalog-title">
        <h2 id="supplier-catalog-title" className="section-title">
          {this.props.title} <span className="muted">({total})</span>
        </h2>

        <form className="filters" role="search" onSubmit={(e) => e.preventDefault()}>
          <input
            className="input"
            type="search"
            name="q"
            placeholder="Название, адрес, телефон…"
            aria-label="Поиск поставщика"
            value={filters.q}
            onChange={this.handleFilterChange}
          />
          <select className="input" name="minRating" aria-label="Минимальный рейтинг" value={filters.minRating} onChange={this.handleFilterChange}>
            <option value="">Любой рейтинг</option>
            {[5, 4, 3, 2].map((r) => (
              <option key={r} value={r}>
                от {r} ★
              </option>
            ))}
          </select>
          <select className="input" name="active" aria-label="Статус" value={filters.active} onChange={this.handleFilterChange}>
            <option value="">Все статусы</option>
            <option value="true">Активные</option>
            <option value="false">Неактивные</option>
          </select>
          <div className="filters__sort" role="group" aria-label="Сортировка">
            {sortButtons.map(([field, label]) => (
              <button
                key={field}
                type="button"
                className={`chip ${filters.sort === field ? `chip--active chip--${filters.order}` : ''}`}
                onClick={() => this.handleSortClick(field)}
              >
                {label}
              </button>
            ))}
          </div>
          <button type="button" className="btn btn--ghost btn--small" onClick={this.handleReset}>
            Сбросить
          </button>
        </form>

        <ErrorMessage error={error} onRetry={() => this.load()} />
        {loading && !items.length ? (
          <Loader text="Загружаем поставщиков…" />
        ) : items.length ? (
          <ul className={`supplier-grid ${loading ? 'is-loading' : ''}`}>{items.map((s) => this.renderCard(s))}</ul>
        ) : (
          <EmptyState title="Поставщики не найдены">
            <p>Измените условия фильтра.</p>
          </EmptyState>
        )}
      </section>
    );
  }
}
