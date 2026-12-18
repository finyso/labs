import { useEffect, useState } from 'react';
import { api } from '../api/client.js';
import { useCart } from '../context/CartContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import PartRecognition from '../components/PartRecognition.jsx';
import AiChat from '../components/AiChat.jsx';
import ErrorBoundary from '../components/ErrorBoundary.jsx';
import { StatusBadge } from '../components/ui/Misc.jsx';

// AI-подбор: Clarifai (распознавание детали по фото) + OpenAI (чат-помощник)
export default function AssistantPage() {
  const { dispatch } = useCart();
  const notify = useToast();
  const [status, setStatus] = useState(null);

  useEffect(() => {
    api.get('/ai/status').then(setStatus).catch(() => setStatus(null));
  }, []);

  const handleImageUpload = (file, result) => {
    notify(`Фото «${file.name}» обработано: найдено деталей — ${result.matches.length}`, 'success');
  };

  const handleError = (err) => notify(err.message || 'Ошибка распознавания', 'error');

  const handleAddToCart = (part) => {
    dispatch({ type: 'add', part });
    notify(`«${part.name}» добавлена в корзину`, 'success');
  };

  return (
    <>
      <header className="page-head">
        <h1 className="page-title">AI-подбор запчастей</h1>
        {status && (
          <p className="ai-status">
            <StatusBadge status={status.clarifai ? 'live' : 'demo'} text={`Clarifai: ${status.clarifai ? 'подключён' : 'демо-режим'}`} />
            <StatusBadge status={status.openai ? 'live' : 'demo'} text={`OpenAI: ${status.openai ? status.model : 'демо-режим'}`} />
          </p>
        )}
      </header>
      <div className="assistant-layout">
        <ErrorBoundary onError={handleError}>
          <PartRecognition onImageUpload={handleImageUpload} onError={handleError} onAddToCart={handleAddToCart} />
        </ErrorBoundary>
        <ErrorBoundary onError={handleError}>
          <AiChat onAddToCart={handleAddToCart} />
        </ErrorBoundary>
      </div>
    </>
  );
}
