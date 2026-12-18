import { useEffect, useReducer, useRef } from 'react';
import { api } from '../api/client.js';
import { Link } from 'react-router-dom';
import { formatMoney } from '../utils/format.js';
import { StatusBadge } from './ui/Misc.jsx';

const GREETING = {
  role: 'assistant',
  content: 'Здравствуйте! Я помогу подобрать запчасти. Напишите марку, модель, год автомобиля и что нужно заменить.',
};

const initialState = { messages: [GREETING], draft: '', pending: false, error: '', mode: null, suggestions: [] };

function chatReducer(state, action) {
  switch (action.type) {
    case 'draft':
      return { ...state, draft: action.value, error: '' };
    case 'send':
      return { ...state, messages: [...state.messages, { role: 'user', content: action.text }], draft: '', pending: true, error: '' };
    case 'reply':
      return {
        ...state,
        pending: false,
        mode: action.mode,
        suggestions: action.suggestions,
        messages: [...state.messages, { role: 'assistant', content: action.text }],
      };
    case 'fail':
      return { ...state, pending: false, error: action.error };
    case 'reset':
      return initialState;
    default:
      return state;
  }
}

const QUICK_PROMPTS = ['Тормозные колодки на Skoda Octavia A7', 'Какое масло для VW Golf 1.4 TSI?', 'Нужен аккумулятор 60 Ач'];

// Чат-помощник по подбору запчастей (OpenAI API) — функциональный компонент с useReducer
export default function AiChat({ onAddToCart = null }) {
  const [state, dispatch] = useReducer(chatReducer, initialState);
  const listRef = useRef(null);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' });
  }, [state.messages, state.pending]);

  const send = async (text) => {
    const content = text.trim();
    if (!content) {
      dispatch({ type: 'fail', error: 'Введите сообщение' });
      return;
    }
    if (content.length > 2000) {
      dispatch({ type: 'fail', error: 'Сообщение не длиннее 2000 символов' });
      return;
    }
    const history = [...state.messages.slice(1), { role: 'user', content }];
    dispatch({ type: 'send', text: content });
    try {
      const data = await api.post('/ai/chat', { messages: history });
      dispatch({ type: 'reply', text: data.reply, mode: data.mode, suggestions: data.suggestions });
    } catch (err) {
      dispatch({ type: 'fail', error: err.errors?.message || err.message });
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    send(state.draft);
  };

  // Enter — отправить, Shift+Enter — перенос строки
  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      send(state.draft);
    }
  };

  return (
    <section className="chat" aria-labelledby="chat-title">
      <header className="chat__head">
        <h2 id="chat-title" className="section-title">
          AI-помощник по подбору запчастей
        </h2>
        {state.mode && <StatusBadge status={state.mode === 'demo' ? 'demo' : 'live'} text={state.mode === 'demo' ? 'Демо-режим' : 'OpenAI'} />}
      </header>
      <ol className="chat__messages" ref={listRef} aria-live="polite">
        {state.messages.map((m, i) => (
          <li key={i} className={`bubble bubble--${m.role}`}>
            {m.content}
          </li>
        ))}
        {state.pending && <li className="bubble bubble--assistant bubble--typing">Печатает…</li>}
      </ol>
      {state.suggestions.length > 0 && (
        <ul className="chat__suggestions" aria-label="Детали из каталога">
          {state.suggestions.map((p) => (
            <li key={p._id} className="suggestion">
              <Link to={`/catalog/${p._id}`}>{p.name}</Link>
              <span className="mono muted">{p.article}</span>
              <strong>{formatMoney(p.price)}</strong>
              {onAddToCart && (
                <button type="button" className="btn btn--small btn--ghost" onClick={() => onAddToCart(p)}>
                  В корзину
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      <div className="chat__quick">
        {QUICK_PROMPTS.map((q) => (
          <button key={q} type="button" className="chip" disabled={state.pending} onClick={() => send(q)}>
            {q}
          </button>
        ))}
      </div>
      <form className="chat__form" onSubmit={handleSubmit}>
        <label className="visually-hidden" htmlFor="chat-input">
          Сообщение
        </label>
        <textarea
          id="chat-input"
          className="input chat__input"
          rows={2}
          maxLength={2000}
          placeholder="Например: колодки на Ford Focus 3, 2014 год"
          value={state.draft}
          onChange={(e) => dispatch({ type: 'draft', value: e.target.value })}
          onKeyDown={handleKeyDown}
        />
        <div className="actions">
          <button type="submit" className="btn btn--accent" disabled={state.pending}>
            Отправить
          </button>
          <button type="button" className="btn btn--ghost" onClick={() => dispatch({ type: 'reset' })}>
            Новый диалог
          </button>
        </div>
        {state.error && (
          <p className="field__error" role="alert">
            {state.error}
          </p>
        )}
      </form>
    </section>
  );
}
