// Обёртка над fetch для JSON API. Ошибки сервера превращаются в ApiError
// с полем errors ({ поле: сообщение }) — формы показывают их под полями.

export class ApiError extends Error {
  constructor(status, message, errors = {}) {
    super(message);
    this.status = status;
    this.errors = errors || {};
  }
}

function toQuery(params = {}) {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') qs.set(k, v);
  });
  const s = qs.toString();
  return s ? `?${s}` : '';
}

async function request(method, url, { body, params, signal } = {}) {
  let res;
  try {
    res = await fetch(`/api${url}${toQuery(params)}`, {
      method,
      credentials: 'same-origin',
      headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal,
    });
  } catch (err) {
    if (err.name === 'AbortError') throw err;
    throw new ApiError(0, 'Сервер недоступен. Проверьте, что API запущен.');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, data.message || `Ошибка ${res.status}`, data.errors);
  return data;
}

export const api = {
  get: (url, params, opts) => request('GET', url, { params, ...opts }),
  post: (url, body, opts) => request('POST', url, { body: body ?? {}, ...opts }),
  put: (url, body, opts) => request('PUT', url, { body, ...opts }),
  del: (url, opts) => request('DELETE', url, opts),
};
