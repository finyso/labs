import { test } from 'node:test';
import assert from 'node:assert/strict';
import { api, uploadImage } from '../src/api.js';
test('fetch wrapper adopts rotated CSRF token and sends JSON with session credentials', async () => { const original = globalThis.fetch; try {
    let sent;
    globalThis.fetch = async (url, options) => { sent = { url, options }; return { ok: true, json: async () => ({ csrf: 'rotated-token', ok: true }) }; };
    await api('/config');
    await api('/products', { method: 'POST', body: { name: 'Торт' } });
    assert.equal(sent.url, '/api/products');
    assert.equal(sent.options.credentials, 'same-origin');
    assert.equal(sent.options.headers['X-CSRF-Token'], 'rotated-token');
    assert.deepEqual(JSON.parse(sent.options.body), { name: 'Торт' });
}
finally {
    globalThis.fetch = original;
} });
test('fetch wrapper reports server validation and provider errors', async () => { const original = globalThis.fetch; try {
    globalThis.fetch = async () => ({ ok: false, status: 503, json: async () => ({ error: 'Добавьте API-ключ' }) });
    await assert.rejects(() => api('/ai/generate', { method: 'POST', body: { prompt: 'торт' } }), /Добавьте API-ключ/);
}
finally {
    globalThis.fetch = original;
} });
test('XHR upload tracks progress, sets CSRF, handles success and rejects HTTP failures', async () => { const original = globalThis.XMLHttpRequest; try {
    let mode = 'success', headers = {};
    globalThis.XMLHttpRequest = class {
        upload = {};
        open(method, url) { assert.equal(method, 'POST'); assert.equal(url, '/api/uploads'); }
        setRequestHeader(key, value) { headers[key] = value; }
        send() { this.upload.onprogress({ lengthComputable: true, loaded: 25, total: 100 }); this.status = mode === 'success' ? 201 : 400; this.responseText = JSON.stringify(mode === 'success' ? { url: '/uploads/photo.png' } : { error: 'Неверный файл' }); this.onload(); }
    };
    const values = [];
    const file = new Blob(['image'], { type: 'image/png' });
    assert.equal(await uploadImage(file, n => values.push(n)), '/uploads/photo.png');
    assert.deepEqual(values, [25, 100]);
    assert.ok('X-CSRF-Token' in headers);
    mode = 'failure';
    await assert.rejects(() => uploadImage(file, () => { }), /Неверный файл/);
}
finally {
    globalThis.XMLHttpRequest = original;
} });
