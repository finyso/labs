'use strict';
const themeToggle = document.getElementById('theme-toggle');
function updateThemeButton() {
    const dark = document.documentElement.dataset.theme === 'dark';
    themeToggle.setAttribute('aria-pressed', String(dark));
    themeToggle.textContent = dark ? 'Светлая тема' : 'Тёмная тема';
}
themeToggle.addEventListener('click', () => {
    document.documentElement.dataset.theme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem('sweet-theme', document.documentElement.dataset.theme); } catch { /* Тема работает и без хранилища. */ }
    updateThemeButton();
});
updateThemeButton();
document.querySelectorAll('.products-grid .product-card').forEach(card => {
    card.addEventListener('pointermove', event => {
        if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        const r = card.getBoundingClientRect();
        card.style.transform = `perspective(800px) rotateX(${-(event.clientY-r.top-r.height/2)/30}deg) rotateY(${(event.clientX-r.left-r.width/2)/25}deg) translateY(-4px)`;
    });
    card.addEventListener('pointerleave', () => { card.style.transform = ''; });
});
