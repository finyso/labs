// Мелкие презентационные компоненты (стрелочные функции со значениями props по умолчанию)

export const Loader = ({ text = 'Загрузка…' }) => (
  <div className="loader" role="status">
    <span className="loader__gear" aria-hidden="true" />
    <span>{text}</span>
  </div>
);

export const EmptyState = ({ title = 'Ничего не найдено', children = null }) => (
  <div className="empty-state">
    <p className="empty-state__title">{title}</p>
    {children}
  </div>
);

export const ErrorMessage = ({ error, onRetry }) =>
  error ? (
    <div className="alert alert--error" role="alert">
      <span>{error.message || String(error)}</span>
      {onRetry && (
        <button type="button" className="btn btn--small btn--ghost" onClick={onRetry}>
          Повторить
        </button>
      )}
    </div>
  ) : null;

const STATUS_LABELS = {
  ok: 'В наличии',
  low: 'Мало',
  out: 'Нет в наличии',
  up: 'Рост',
  down: 'Снижение',
  flat: 'Без изменений',
  demo: 'Демо-режим',
  live: 'API подключён',
  checked: 'Проверен',
  reserved: 'Зарезервирован',
  notified: 'Поставщик уведомлён',
  cancelled: 'Отменён',
};

export const StatusBadge = ({ status = 'flat', text }) => (
  <span className={`badge badge--${status}`}>
    <span className="badge__dot" aria-hidden="true" />
    {text ?? STATUS_LABELS[status] ?? status}
  </span>
);

export const stockStatus = (available) => (available <= 0 ? 'out' : available < 10 ? 'low' : 'ok');

export const Pagination = ({ page = 1, pages = 1, onPage }) => {
  if (pages <= 1) return null;
  const nums = Array.from({ length: pages }, (_, i) => i + 1);
  return (
    <nav className="pagination" aria-label="Страницы">
      <button type="button" className="pagination__btn" disabled={page <= 1} onClick={() => onPage(page - 1)}>
        ←
      </button>
      {nums.map((n) => (
        <button
          key={n}
          type="button"
          className={`pagination__btn ${n === page ? 'pagination__btn--active' : ''}`}
          aria-current={n === page ? 'page' : undefined}
          onClick={() => onPage(n)}
        >
          {n}
        </button>
      ))}
      <button type="button" className="pagination__btn" disabled={page >= pages} onClick={() => onPage(page + 1)}>
        →
      </button>
    </nav>
  );
};

/** Заголовок сортируемой колонки таблицы: клик передаёт имя поля в обработчик. */
export const SortHeader = ({ field, label, sort, order, onSort }) => {
  const active = sort === field;
  return (
    <th scope="col" aria-sort={active ? (order === 'asc' ? 'ascending' : 'descending') : 'none'}>
      <button type="button" className={`th-sort ${active ? `th-sort--${order}` : ''}`} onClick={() => onSort(field)}>
        {label}
      </button>
    </th>
  );
};
