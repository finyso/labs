import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client.js';
import { useCart } from '../context/CartContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import DateStamp from '../components/ui/DateStamp.jsx';
import { EmptyState, StatusBadge } from '../components/ui/Misc.jsx';
import { formatMoney } from '../utils/format.js';

const STEPS = [
  { key: 'check', title: 'Проверка наличия' },
  { key: 'reserve', title: 'Резервирование' },
  { key: 'notify', title: 'Уведомление поставщику' },
];

const initialSteps = () => Object.fromEntries(STEPS.map((s) => [s.key, { state: 'waiting', text: '' }]));

const StepList = ({ steps }) => (
  <ol className="steps">
    {STEPS.map((s, i) => (
      <li key={s.key} className={`steps__item steps__item--${steps[s.key].state}`}>
        <span className="steps__num">{i + 1}</span>
        <span className="steps__title">{s.title}</span>
        {steps[s.key].text && <span className="steps__text">{steps[s.key].text}</span>}
      </li>
    ))}
  </ol>
);

const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Корзина и цепочка оформления заказа (Promise + async/await): проверка наличия → резервирование → уведомление поставщику
export default function CartPage() {
  const { items, total, dispatch } = useCart();
  const notify = useToast();
  const [steps, setSteps] = useState(initialSteps);
  const [running, setRunning] = useState(false);
  const [orders, setOrders] = useState([]);

  const loadOrders = useCallback(() => {
    api.get('/orders').then((d) => setOrders(d.items)).catch(() => {});
  }, []);

  useEffect(() => loadOrders(), [loadOrders]);

  const setStep = (key, state, text = '') => setSteps((s) => ({ ...s, [key]: { state, text } }));

  // Каждый шаг зависит от результата предыдущего, поэтому выполняются строго последовательно
  const placeOrder = async () => {
    const payload = { items: items.map((i) => ({ part: i.part._id, quantity: i.quantity })) };
    setSteps(initialSteps());
    setRunning(true);
    let current = 'check';
    try {
      setStep('check', 'running');
      const check = await api.post('/orders/check', payload);
      if (!check.ok) {
        const missing = check.items.filter((i) => !i.ok).map((i) => `${i.name}: доступно ${i.available}`);
        throw new Error(`Недостаточно товара — ${missing.join('; ')}`);
      }
      setStep('check', 'done', 'Все позиции в наличии');
      await pause(400); // небольшая пауза, чтобы шаги цепочки были видны пользователю

      current = 'reserve';
      setStep('reserve', 'running');
      const order = await api.post('/orders/reserve', payload);
      setStep('reserve', 'done', `Заказ №${order._id.slice(-6)} на ${formatMoney(order.total)}`);
      await pause(400);

      current = 'notify';
      setStep('notify', 'running');
      const notified = await api.post(`/orders/${order._id}/notify`);
      const names = notified.notifications.map((n) => n.supplier?.name).join(', ') || 'нет поставщиков';
      setStep('notify', 'done', `Отправлено: ${names}`);

      dispatch({ type: 'clear' });
      notify('Заказ оформлен, поставщики уведомлены', 'success');
      loadOrders();
    } catch (err) {
      setStep(current, 'failed', err.message);
      notify(`Ошибка на шаге «${STEPS.find((s) => s.key === current).title}»`, 'error');
    } finally {
      setRunning(false);
    }
  };

  const handleCancelOrder = async (id) => {
    try {
      await api.post(`/orders/${id}/cancel`);
      notify('Заказ отменён, резерв снят', 'info');
      loadOrders();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const showSteps = Object.values(steps).some((s) => s.state !== 'waiting');

  return (
    <>
      <h1 className="page-title">Корзина</h1>
      {items.length ? (
        <section className="panel" aria-labelledby="cart-items-title">
          <h2 id="cart-items-title" className="section-title">
            Позиции
          </h2>
          <ul className="cart-list">
            {items.map((i) => (
              <li key={i.part._id} className="cart-item">
                <Link to={`/catalog/${i.part._id}`} className="cart-item__name">
                  {i.part.name}
                </Link>
                <span className="mono muted">{i.part.article}</span>
                <label className="visually-hidden" htmlFor={`q-${i.part._id}`}>
                  Количество
                </label>
                <input
                  id={`q-${i.part._id}`}
                  className="input cart-item__qty"
                  type="number"
                  min="1"
                  max="1000"
                  value={i.quantity}
                  disabled={running}
                  onChange={(e) => dispatch({ type: 'setQuantity', id: i.part._id, quantity: Number(e.target.value) || 1 })}
                />
                <span className="cart-item__sum">{formatMoney(i.part.price * i.quantity)}</span>
                <button
                  type="button"
                  className="btn btn--small btn--ghost"
                  disabled={running}
                  aria-label={`Убрать ${i.part.name}`}
                  onClick={() => dispatch({ type: 'remove', id: i.part._id })}
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
          <p className="cart-total">
            Итого: <strong>{formatMoney(total)}</strong>
          </p>
          <div className="actions">
            <button type="button" className="btn btn--accent" disabled={running} onClick={placeOrder}>
              {running ? 'Оформляем…' : 'Оформить заказ'}
            </button>
            <button type="button" className="btn btn--ghost" disabled={running} onClick={() => dispatch({ type: 'clear' })}>
              Очистить корзину
            </button>
          </div>
        </section>
      ) : (
        <EmptyState title="Корзина пуста">
          <Link to="/catalog">Перейти в каталог</Link>
        </EmptyState>
      )}

      {showSteps && (
        <section className="panel" aria-labelledby="chain-title">
          <h2 id="chain-title" className="section-title">
            Оформление заказа
          </h2>
          <StepList steps={steps} />
        </section>
      )}

      {orders.length > 0 && (
        <section aria-labelledby="orders-title">
          <h2 id="orders-title" className="section-title">
            Мои заказы
          </h2>
          <ul className="orders">
            {orders.map((o) => (
              <li key={o._id} className="order">
                <header className="order__head">
                  <strong>№{o._id.slice(-6)}</strong>
                  <StatusBadge status={o.status} />
                  <span>{formatMoney(o.total)}</span>
                  <DateStamp date={o.createdAt} compact />
                </header>
                <p className="muted small">{o.items.map((i) => `${i.part?.name || 'удалённая деталь'} × ${i.quantity}`).join('; ')}</p>
                {o.notifications.map((n, idx) => (
                  <p key={idx} className="order__note">
                    → {n.supplier?.name}: {n.message}
                  </p>
                ))}
                {o.status !== 'cancelled' && (
                  <button type="button" className="btn btn--small btn--ghost" onClick={() => handleCancelOrder(o._id)}>
                    Отменить заказ
                  </button>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
