import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

const ToastContext = createContext(() => {});
const AUTO_HIDE_MS = 3000;

let nextId = 1;

// Уведомления автоматически скрываются через 3 секунды (setTimeout)
export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const timers = useRef(new Map());

  const dismiss = useCallback((id) => {
    clearTimeout(timers.current.get(id));
    timers.current.delete(id);
    setToasts((list) => list.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback(
    (message, type = 'info') => {
      const id = nextId++;
      setToasts((list) => [...list.slice(-3), { id, message, type }]);
      timers.current.set(id, setTimeout(() => dismiss(id), AUTO_HIDE_MS));
    },
    [dismiss],
  );

  useEffect(() => {
    const map = timers.current;
    return () => map.forEach((t) => clearTimeout(t));
  }, []);

  const value = useMemo(() => notify, [notify]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast toast--${t.type}`}>
            <span className="toast__text">{t.message}</span>
            <button type="button" className="toast__close" aria-label="Закрыть уведомление" onClick={() => dismiss(t.id)}>
              ×
            </button>
            <span className="toast__timer" />
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);
