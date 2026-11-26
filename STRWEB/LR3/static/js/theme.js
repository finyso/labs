// Применяем тему до отрисовки страницы, чтобы избежать светлой вспышки.
try { document.documentElement.dataset.theme = localStorage.getItem('sweet-theme') === 'dark' ? 'dark' : 'light'; }
catch { document.documentElement.dataset.theme = 'light'; }
