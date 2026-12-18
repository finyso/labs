import { useEffect, useState } from 'react';
import { api } from '../api/client.js';

// Справочники для выпадающих списков: поставщики и детали грузятся параллельно (Promise.all)
export function useReferenceData() {
  const [data, setData] = useState({ suppliers: [], parts: [], loading: true, error: null });

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([
      api.get('/suppliers', { limit: 100, sort: 'name' }, { signal: controller.signal }),
      api.get('/parts', { limit: 100, sort: 'name' }, { signal: controller.signal }),
    ])
      .then(([s, p]) => setData({ suppliers: s.items, parts: p.items, loading: false, error: null }))
      .catch((error) => {
        if (error.name !== 'AbortError') setData((d) => ({ ...d, loading: false, error }));
      });
    return () => controller.abort();
  }, []);

  return data;
}
