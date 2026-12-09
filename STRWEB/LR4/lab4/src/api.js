export let csrf = '';
export async function api(url, options = {}) {
    const response = await fetch('/api' + url, { credentials: 'same-origin', ...options, headers: { ...(options.body ? { 'Content-Type': 'application/json' } : {}), 'X-CSRF-Token': csrf, ...options.headers }, body: options.body ? JSON.stringify(options.body) : undefined });
    const data = await response.json();
    if (!response.ok)
        throw new Error(data.error || `Ошибка ${response.status}`);
    if (data.csrf)
        csrf = data.csrf;
    return data;
}
export function uploadImage(file, onProgress) {
    return new Promise((resolve, reject) => { const xhr = new XMLHttpRequest(); xhr.open('POST', '/api/uploads'); xhr.setRequestHeader('X-CSRF-Token', csrf); xhr.upload.onprogress = e => { if (e.lengthComputable)
        onProgress(Math.round(e.loaded / e.total * 100)); }; xhr.onload = () => { let data; try {
        data = JSON.parse(xhr.responseText);
    }
    catch {
        return reject(new Error('Некорректный ответ сервера'));
    } if (xhr.status < 200 || xhr.status >= 300)
        return reject(new Error(data.error || 'Ошибка загрузки')); onProgress(100); resolve(data.url); }; xhr.onerror = () => reject(new Error('Сеть недоступна')); xhr.onabort = () => reject(new Error('Загрузка отменена')); xhr.timeout = 60000; xhr.ontimeout = () => reject(new Error('Время загрузки истекло')); const body = new FormData(); body.append('image', file); xhr.send(body); });
}
