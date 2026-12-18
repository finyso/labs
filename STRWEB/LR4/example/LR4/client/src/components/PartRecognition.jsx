import { useEffect, useRef, useState } from 'react';
import { xhrRequest } from '../api/xhr.js';
import { validateImage } from '../utils/validators.js';
import { formatBytes } from '../utils/format.js';
import ProgressBar from './ui/ProgressBar.jsx';
import PartCard from './PartCard.jsx';
import { StatusBadge } from './ui/Misc.jsx';

/**
 * PartRecognition — функциональный компонент с useState (вариант 7): загрузка фото детали
 * для распознавания через Clarifai. Файл отправляется XMLHttpRequest с отображением прогресса.
 * Обработчики-пропсы: onImageUpload(file, result) — после успешного распознавания, onError(error).
 */
export default function PartRecognition({ onImageUpload = () => {}, onError = () => {}, onAddToCart = null }) {
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState('');
  const [dragOver, setDragOver] = useState(false);
  const [progress, setProgress] = useState(0);
  const [stage, setStage] = useState('idle'); // idle | uploading | analyzing | done | error
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const inputRef = useRef(null);
  const requestRef = useRef(null);

  // Освобождаем object URL предыдущего превью
  useEffect(() => () => preview && URL.revokeObjectURL(preview), [preview]);
  useEffect(() => () => requestRef.current?.abort(), []);

  const selectFile = (f) => {
    const problem = validateImage(f);
    setResult(null);
    setProgress(0);
    if (problem) {
      setError(problem);
      setStage('error');
      onError(new Error(problem));
      return;
    }
    setError('');
    setStage('idle');
    setFile(f);
    setPreview(URL.createObjectURL(f));
  };

  const handleInputChange = (e) => {
    if (e.target.files?.[0]) selectFile(e.target.files[0]);
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    setDragOver(true);
  };

  const handleDragLeave = () => setDragOver(false);

  const handleDrop = (e) => {
    e.preventDefault();
    setDragOver(false);
    if (e.dataTransfer.files?.[0]) selectFile(e.dataTransfer.files[0]);
  };

  const handleZoneKeyDown = (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      inputRef.current?.click();
    }
  };

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!file) {
      setError('Сначала выберите фото детали');
      return;
    }
    const body = new FormData();
    body.append('image', file);
    setStage('uploading');
    setError('');
    const req = xhrRequest({
      method: 'POST',
      url: '/ai/recognize',
      body,
      onUploadProgress: ({ percent }) => {
        setProgress(percent);
        if (percent >= 100) setStage('analyzing');
      },
    });
    requestRef.current = req;
    try {
      const data = await req.promise;
      setResult(data);
      setStage('done');
      onImageUpload(file, data);
    } catch (err) {
      if (err.name === 'AbortError') {
        setStage('idle');
        return;
      }
      setError(err.errors?.image || err.message);
      setStage('error');
      onError(err);
    } finally {
      requestRef.current = null;
    }
  };

  const handleCancel = () => requestRef.current?.abort();

  const handleClear = () => {
    setFile(null);
    setPreview('');
    setResult(null);
    setProgress(0);
    setStage('idle');
    setError('');
    if (inputRef.current) inputRef.current.value = '';
  };

  const busy = stage === 'uploading' || stage === 'analyzing';

  return (
    <section className="recognition" aria-labelledby="recognition-title">
      <h2 id="recognition-title" className="section-title">
        Распознавание детали по фото
      </h2>
      <form className="recognition__form" onSubmit={handleUpload}>
        <div
          className={`dropzone ${dragOver ? 'dropzone--over' : ''} ${preview ? 'dropzone--filled' : ''}`}
          role="button"
          tabIndex={0}
          aria-label="Выбрать или перетащить фото детали"
          onClick={() => inputRef.current?.click()}
          onKeyDown={handleZoneKeyDown}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
        >
          {preview ? (
            <img className="dropzone__preview" src={preview} alt="Предпросмотр загружаемой детали" />
          ) : (
            <span className="dropzone__hint">
              <span className="dropzone__icon" aria-hidden="true" />
              Перетащите фото сюда или нажмите для выбора
              <small>JPEG, PNG, WebP — до 5 МБ</small>
            </span>
          )}
        </div>
        <input
          ref={inputRef}
          id="part-photo"
          className="visually-hidden"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={handleInputChange}
        />
        {file && (
          <p className="muted small">
            {file.name} · {formatBytes(file.size)}
          </p>
        )}
        {(busy || stage === 'done') && (
          <ProgressBar
            percent={stage === 'analyzing' ? null : progress}
            label="Загрузка изображения"
            status={stage === 'done' ? 'done' : 'active'}
          />
        )}
        {stage === 'analyzing' && <p className="muted small">Файл загружен, идёт распознавание…</p>}
        {error && (
          <p className="field__error" role="alert">
            {error}
          </p>
        )}
        <div className="actions">
          <button type="submit" className="btn btn--accent" disabled={!file || busy}>
            Распознать
          </button>
          {busy && (
            <button type="button" className="btn btn--ghost" onClick={handleCancel}>
              Отменить
            </button>
          )}
          {file && !busy && (
            <button type="button" className="btn btn--ghost" onClick={handleClear}>
              Очистить
            </button>
          )}
        </div>
      </form>

      {result && (
        <div className="recognition__result">
          <p>
            <StatusBadge status={result.mode === 'demo' ? 'demo' : 'live'} text={result.mode === 'demo' ? 'Демо-режим' : 'Clarifai'} />
          </p>
          {result.notice && <p className="alert alert--warning">{result.notice}</p>}
          {result.concepts.length > 0 && (
            <ul className="concepts" aria-label="Что распознано на фото">
              {result.concepts.map((c) => (
                <li key={c.name} className="concept">
                  <span className="concept__name">{c.name}</span>
                  <span className="concept__bar" style={{ '--value': `${Math.round(c.value * 100)}%` }} />
                  <span className="concept__value">{Math.round(c.value * 100)}%</span>
                </li>
              ))}
            </ul>
          )}
          <h3 className="subsection-title">Подходящие детали из каталога</h3>
          {result.matches.length ? (
            <div className="parts-grid parts-grid--small">
              {result.matches.map((p) => (
                <PartCard key={p._id} part={p} onAddToCart={onAddToCart} />
              ))}
            </div>
          ) : (
            <p className="muted">Совпадений в каталоге не найдено — попробуйте другое фото или спросите AI-помощника.</p>
          )}
        </div>
      )}
    </section>
  );
}
