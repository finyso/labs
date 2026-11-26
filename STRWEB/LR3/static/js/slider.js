'use strict';
class SweetSlider {
    constructor(root, options = {}) {
        this.root = root;
        this.options = {loop:true, navs:true, pags:true, auto:true, stopMouseHover:true, delay:5, ...options};
        this.slides = [...root.querySelectorAll('.banner-slide')];
        this.dots = [...root.querySelectorAll('.banner-dot')];
        this.index = 0; this.hovered = false; this.focused = false;
        root.querySelector('.banner-prev').addEventListener('click', () => this.go(this.index-1));
        root.querySelector('.banner-next').addEventListener('click', () => this.go(this.index+1));
        this.dots.forEach((dot, i) => dot.addEventListener('click', () => this.go(i)));
        root.addEventListener('mouseenter', () => { this.hovered = true; this.start(); });
        root.addEventListener('mouseleave', () => { this.hovered = false; this.start(); });
        root.addEventListener('focusin', () => { this.focused = true; this.start(); });
        root.addEventListener('focusout', event => { if (!root.contains(event.relatedTarget)) { this.focused = false; this.start(); } });
        document.addEventListener('visibilitychange', () => this.start());
        this.render(); this.start();
    }
    configure(options) { Object.assign(this.options, options); this.render(); this.start(); }
    go(index) {
        const count = this.slides.length;
        if (!count) return;
        this.index = this.options.loop ? (index+count)%count : Math.max(0,Math.min(index,count-1));
        this.render(); this.start();
    }
    render() {
        this.slides.forEach((slide, i) => { slide.classList.toggle('active',i===this.index); slide.hidden=i!==this.index; });
        this.dots.forEach((dot,i) => { dot.classList.toggle('active', i===this.index); dot.setAttribute('aria-pressed', String(i===this.index)); });
        this.root.querySelector('.banner-counter').textContent = `${this.index+1}/${this.slides.length}`;
        this.root.querySelector('.banner-dots').hidden = !this.options.pags;
        this.root.querySelectorAll('.banner-nav').forEach(button => { button.hidden = !this.options.navs; });
        this.root.querySelector('.banner-prev').disabled = this.slides.length<2 || (!this.options.loop && this.index===0);
        this.root.querySelector('.banner-next').disabled = this.slides.length<2 || (!this.options.loop && this.index===this.slides.length-1);
    }
    start() {
        clearTimeout(this.timer);
        if (!this.options.auto || this.slides.length<2 || document.hidden || this.focused || (this.hovered && this.options.stopMouseHover)) return;
        if (!this.options.loop && this.index===this.slides.length-1) return;
        this.timer = setTimeout(() => this.go(this.index+1), Math.max(1,Number(this.options.delay)||5)*1000);
    }
}
const sliderRoot = document.querySelector('.banner-slider');
if (sliderRoot) {
    window.sweetSlider = new SweetSlider(sliderRoot, {delay:Number(sliderRoot.dataset.delay)||5});
    document.querySelectorAll('[data-slider-option]').forEach(input => input.addEventListener('change', () => sweetSlider.configure({[input.dataset.sliderOption]:input.checked})));
    const settings = document.getElementById('slider-settings');
    settings?.addEventListener('submit', async event => {
        event.preventDefault();
        const status = document.getElementById('slider-status');
        try {
            const response = await fetch(settings.action, {method:'POST',body:new FormData(settings)});
            const data = await response.json();
            if (!response.ok) throw new Error(data.error || 'Не удалось сохранить настройки.');
            sweetSlider.configure({delay:data.delay}); status.textContent = 'Интервал сохранён для всех посетителей.';
        } catch (error) { status.textContent = error.message; }
    });
}
