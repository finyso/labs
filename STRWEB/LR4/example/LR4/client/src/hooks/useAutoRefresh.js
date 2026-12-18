import { useCallback, useEffect, useRef, useState } from 'react';
import { storage } from '../utils/storage.js';

/**
 * Периодическое обновление на цепочке setTimeout с сохранением состояния таймера в localStorage:
 * время следующего запуска и признак паузы переживают перезагрузку страницы.
 * Возвращает секунды до следующего обновления (для обратного отсчёта).
 */
export function useAutoRefresh(key, intervalMs, callback) {
  const saved = storage.get(key, {});
  const [paused, setPaused] = useState(Boolean(saved.paused));
  const [nextAt, setNextAt] = useState(() => (saved.nextAt && saved.nextAt > Date.now() ? saved.nextAt : Date.now() + intervalMs));
  const [secondsLeft, setSecondsLeft] = useState(() => Math.ceil((nextAt - Date.now()) / 1000));
  const callbackRef = useRef(callback);

  useEffect(() => {
    callbackRef.current = callback;
  }, [callback]);

  useEffect(() => {
    storage.set(key, { nextAt, paused, intervalMs });
  }, [key, nextAt, paused, intervalMs]);

  // Основной таймер: срабатывает в момент nextAt, затем планирует следующий
  useEffect(() => {
    if (paused) return undefined;
    const id = setTimeout(() => {
      callbackRef.current?.();
      setNextAt(Date.now() + intervalMs);
    }, Math.max(0, nextAt - Date.now()));
    return () => clearTimeout(id);
  }, [nextAt, paused, intervalMs]);

  // Обратный отсчёт: тик раз в секунду тоже через setTimeout
  useEffect(() => {
    if (paused) return undefined;
    let id;
    const tick = () => {
      setSecondsLeft(Math.max(0, Math.ceil((nextAt - Date.now()) / 1000)));
      id = setTimeout(tick, 1000 - (Date.now() % 1000));
    };
    tick();
    return () => clearTimeout(id);
  }, [nextAt, paused]);

  const refreshNow = useCallback(() => {
    callbackRef.current?.();
    setNextAt(Date.now() + intervalMs);
  }, [intervalMs]);

  const togglePause = useCallback(() => {
    setPaused((p) => {
      if (p) setNextAt(Date.now() + intervalMs);
      return !p;
    });
  }, [intervalMs]);

  return { secondsLeft, paused, togglePause, refreshNow, nextAt };
}
