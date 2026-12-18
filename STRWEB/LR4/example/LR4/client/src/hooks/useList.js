import { useCallback, useEffect, useState } from 'react';
import { api } from '../api/client.js';

/** Загрузка списка с сервера с параметрами поиска/сортировки/страницы. */
export function useList(url, initialQuery) {
  const [query, setQuery] = useState(initialQuery);
  const [result, setResult] = useState({ items: [], total: 0, pages: 1, page: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setResult(await api.get(url, query));
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [url, query]);

  useEffect(() => {
    load();
  }, [load]);

  const update = useCallback((patch) => setQuery((q) => ({ ...q, page: 1, ...patch })), []);

  // Клик по заголовку: та же колонка — меняем направление, другая — сортируем по возрастанию
  const toggleSort = useCallback(
    (field) => setQuery((q) => ({ ...q, sort: field, order: q.sort === field && q.order === 'asc' ? 'desc' : 'asc' })),
    [],
  );

  return { query, update, toggleSort, result, loading, error, reload: load };
}
