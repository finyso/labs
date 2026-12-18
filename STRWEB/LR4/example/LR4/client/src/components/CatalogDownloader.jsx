import { useEffect, useRef, useState } from 'react';
import { xhrRequest } from '../api/xhr.js';
import { formatBytes } from '../utils/format.js';
import ProgressBar from './ui/ProgressBar.jsx';

// XMLHttpRequest: отслеживание прогресса загрузки большого каталога запчастей (вариант 7)
const CatalogDownloader = ({ throttleMs = 20, onLoaded = () => {} }) => {
  const [state, setState] = useState({ status: 'idle', percent: 0, loaded: 0, total: 0, error: '' });
  const [data, setData] = useState(null);
  const reqRef = useRef(null);
  const startedAt = useRef(0);

  useEffect(() => () => reqRef.current?.abort(), []);

  const handleDownload = async () => {
    setData(null);
    setState({ status: 'loading', percent: 0, loaded: 0, total: 0, error: '' });
    startedAt.current = performance.now();
    const req = xhrRequest({
      url: `/catalog/export?throttle=${throttleMs}`,
      onDownloadProgress: ({ loaded, total, percent }) => setState((s) => ({ ...s, loaded, total, percent })),
    });
    reqRef.current = req;
    try {
      const json = await req.promise;
      setData(json);
      setState((s) => ({ ...s, status: 'done', percent: 100 }));
      onLoaded(json);
    } catch (err) {
      setState((s) => ({ ...s, status: err.name === 'AbortError' ? 'cancelled' : 'error', error: err.message }));
    } finally {
      reqRef.current = null;
    }
  };

  const handleSave = () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `autoparts-catalog-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const seconds = (performance.now() - startedAt.current) / 1000;
  const speed = state.loaded && seconds > 0 ? `${formatBytes(state.loaded / seconds)}/с` : '';

  return (
    <section className="downloader" aria-labelledby="downloader-title">
      <h2 id="downloader-title" className="section-title">
        Полный каталог запчастей
      </h2>
      <p className="muted">Все детали, поставщики, история закупок и цен одним файлом JSON.</p>
      {state.status !== 'idle' && (
        <>
          <ProgressBar
            percent={state.percent}
            label="Загрузка каталога"
            status={state.status === 'done' ? 'done' : state.status === 'error' ? 'error' : 'active'}
          />
          <p className="muted small mono">
            {formatBytes(state.loaded)} из {state.total ? formatBytes(state.total) : '?'} {speed && `· ${speed}`}
          </p>
        </>
      )}
      {state.status === 'error' && <p className="field__error">{state.error}</p>}
      {state.status === 'cancelled' && <p className="muted">Загрузка отменена.</p>}
      {data && (
        <p className="downloader__summary">
          Загружено: {data.parts.length} деталей, {data.suppliers.length} поставщиков, {data.purchases.length} закупок,{' '}
          {data.priceChanges.length} изменений цен.
        </p>
      )}
      <div className="actions">
        {state.status === 'loading' ? (
          <button type="button" className="btn btn--ghost" onClick={() => reqRef.current?.abort()}>
            Отменить
          </button>
        ) : (
          <button type="button" className="btn" onClick={handleDownload}>
            {data ? 'Загрузить заново' : 'Загрузить каталог'}
          </button>
        )}
        {data && (
          <button type="button" className="btn btn--ghost" onClick={handleSave}>
            Сохранить файл
          </button>
        )}
      </div>
    </section>
  );
};

export default CatalogDownloader;
