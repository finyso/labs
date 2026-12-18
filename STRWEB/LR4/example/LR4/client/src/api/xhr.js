import { ApiError } from './client.js';

/**
 * XMLHttpRequest, обёрнутый в Promise. В отличие от fetch, XHR даёт события прогресса
 * и для отправки (xhr.upload.onprogress), и для получения (xhr.onprogress).
 * Возвращает { promise, abort } — загрузку можно отменить.
 */
export function xhrRequest({ method = 'GET', url, body, onUploadProgress, onDownloadProgress, responseType = 'json' }) {
  const xhr = new XMLHttpRequest();
  const promise = new Promise((resolve, reject) => {
    xhr.open(method, `/api${url}`);
    xhr.responseType = responseType;
    xhr.withCredentials = true;

    if (onUploadProgress) {
      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable) onUploadProgress({ loaded: e.loaded, total: e.total, percent: Math.round((e.loaded / e.total) * 100) });
      };
    }
    if (onDownloadProgress) {
      xhr.onprogress = (e) => {
        const total = e.lengthComputable ? e.total : 0;
        onDownloadProgress({ loaded: e.loaded, total, percent: total ? Math.round((e.loaded / total) * 100) : null });
      };
    }

    xhr.onload = () => {
      const data = xhr.response ?? {};
      if (xhr.status >= 200 && xhr.status < 300) resolve(data);
      else reject(new ApiError(xhr.status, data?.message || `Ошибка ${xhr.status}`, data?.errors));
    };
    xhr.onerror = () => reject(new ApiError(0, 'Сетевая ошибка при передаче данных'));
    xhr.onabort = () => reject(new DOMException('Загрузка отменена', 'AbortError'));
    xhr.send(body ?? null);
  });
  return { promise, abort: () => xhr.abort() };
}
