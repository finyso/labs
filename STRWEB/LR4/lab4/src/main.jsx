import React, { useState, useEffect, useContext, createContext, Component, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Routes, Route, NavLink, Link, useParams, useNavigate } from 'react-router-dom';
import { api, uploadImage } from './api';
import './styles.css';
const Context = createContext();
const useApp = () => useContext(Context);
const money = n => new Intl.NumberFormat('ru-BY', { style: 'currency', currency: 'BYN' }).format(n || 0);
const statuses = { consultation: 'Консультация', design: 'Дизайн', preparing: 'Готовится', ready: 'Готов', delivering: 'Доставляется', completed: 'Завершён', cancelled: 'Отменён' };
const nextStatus = { consultation: 'design', design: 'preparing', preparing: 'ready', ready: 'delivering', delivering: 'completed' };
const DateStamp = ({ value, label = 'Добавлено' }) => value ? <div className="date-stamp"><span>{label}: {new Date(value).toLocaleString('ru-RU')}</span><span>UTC: {new Date(value).toISOString().replace('T', ' ').replace('.000Z', '')}</span></div> : null;
const PageTitle = ({ eyebrow = 'Кондитерская «Сладкая жизнь»', title, children }) => <div className="page-title"><div><p className="eyebrow">{eyebrow}</p><h1>{title}</h1></div>{children}</div>;
const Field = ({ label, children }) => <label className="field"><span>{label}</span>{children}</label>;
const Empty = ({ children = 'Пока ничего нет' }) => <div className="empty">{children}</div>;
function ImageDrop({ onUpload, disabled = false }) {
    const [dragging, setDragging] = useState(false), [progress, setProgress] = useState(0), [error, setError] = useState(''), [uploading, setUploading] = useState(false);
    async function send(file) { if (!file || disabled || uploading)
        return; if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024) {
        setError('Выберите JPEG, PNG или WebP до 5 МБ');
        return;
    } setUploading(true); setError(''); setProgress(0); try {
        onUpload(await uploadImage(file, setProgress));
    }
    catch (e) {
        setError(e.message);
    }
    finally {
        setUploading(false);
    } }
    return <div className={'drop-zone ' + (dragging ? 'dragging' : '')} onDragOver={e => { e.preventDefault(); if (!disabled)
        setDragging(true); }} onDragLeave={() => setDragging(false)} onDrop={e => { e.preventDefault(); setDragging(false); send(e.dataTransfer.files[0]); }}><Field label="Перетащите сюда фото десерта или выберите файл"><input type="file" accept="image/png,image/jpeg,image/webp" disabled={disabled || uploading} onChange={e => send(e.target.files[0])}/></Field><progress max="100" value={progress} aria-label="Загрузка перетаскиваемого фото"/><span> {progress}%</span>{error && <p className="error" role="alert">{error}</p>}</div>;
}
function App() {
    const [config, setConfig] = useState(null), [notice, setNotice] = useState(''), [error, setError] = useState(''), [theme, setTheme] = useState(() => localStorage.getItem('sweet-theme') || 'light');
    const notify = message => setNotice(message);
    const reload = () => api('/config').then(setConfig).catch(e => setError(e.message));
    useEffect(() => { reload(); }, []);
    useEffect(() => { document.documentElement.dataset.theme = theme; localStorage.setItem('sweet-theme', theme); }, [theme]);
    useEffect(() => { if (notice) {
        const timer = setTimeout(() => setNotice(''), 5000);
        return () => clearTimeout(timer);
    } }, [notice]);
    if (!config)
        return <main><p role="status">{error || 'Открываем кондитерскую…'}</p></main>;
    return <Context.Provider value={{ config, user: config.user, reload, notify }}><BrowserRouter><header><Link className="brand" to="/">Сладкая жизнь<span>кондитерская ручной работы</span></Link><nav aria-label="Основная навигация">{[['/catalog', 'Каталог'], ['/designer', 'Свой торт'], ['/recipes', 'Рецепты'], ['/orders', 'Заказы'], ['/finance', 'Финансы'], ['/manage', 'Управление']].map(([to, label]) => <NavLink key={to} to={to}>{label}</NavLink>)}</nav><div className="header-actions"><button className="icon-button" aria-label="Сменить тему" onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}>{theme === 'light' ? '☾' : '☀'}</button>{config.user ? <><span>{config.user.username}</span><button onClick={async () => { try {
        await api('/auth/logout', { method: 'POST' });
        await reload();
        notify('Вы вышли');
    }
    catch (e) {
        notify(e.message);
    } }}>Выйти</button></> : <Link className="button small" to="/login">Войти</Link>}</div></header><Clock />{config.user && <ReadyWatcher key={config.user.id}/>}{notice && <div role="status" className="toast" onClick={() => setNotice('')}>{notice}<span>×</span></div>}<main><Routes><Route path="/" element={<Home />}/><Route path="/catalog" element={<Catalog />}/><Route path="/catalog/:id" element={<ProductDetail />}/><Route path="/designer" element={<CakeDesigner />}/><Route path="/recipes" element={<Recipes />}/><Route path="/orders" element={config.user ? <OrderManager key={config.user.id} notify={notify}/> : <LoginRequired />}/><Route path="/finance" element={config.user ? <Finance /> : <LoginRequired />}/><Route path="/manage" element={config.user ? <Manage /> : <LoginRequired />}/><Route path="/login" element={<Login />}/><Route path="*" element={<Empty>Страница не найдена. <Link to="/">На главную</Link></Empty>}/></Routes></main><footer><div className="brand">Сладкая жизнь</div><p>Натуральные ингредиенты. Ручная работа. Ваш особенный повод.</p><small>Лабораторная работа 4 · Вариант 24 · React + Express + MongoDB</small></footer></BrowserRouter></Context.Provider>;
}
function ReadyWatcher() {
    const { notify } = useApp();
    useEffect(() => { let active = true, timer; async function check() { let delay = 10000; try {
        const orders = await api('/orders');
        if (!active)
            return;
        for (const order of orders) {
            const key = 'sweet-ready:' + order._id;
            if (order.status === 'preparing') {
                localStorage.setItem(key, order.readyAt);
                delay = Math.min(delay, Math.max(1000, new Date(order.readyAt).getTime() - Date.now()));
            }
            else
                localStorage.removeItem(key);
        }
        const notes = await api('/notifications');
        if (!active)
            return;
        for (const note of notes.filter(n => !n.read)) {
            const key = 'sweet-notified:' + note._id;
            if (!localStorage.getItem(key)) {
                localStorage.setItem(key, 'yes');
                notify(note.message);
            }
        }
    }
    catch { /* Retry after a temporary network failure. */ }
    finally {
        if (active)
            timer = setTimeout(check, delay);
    } } check(); return () => { active = false; clearTimeout(timer); }; }, []);
    return null;
}
function Clock() { const [now, setNow] = useState(new Date()); useEffect(() => { const id = setInterval(() => setNow(new Date()), 1000); return () => clearInterval(id); }, []); return <aside className="clock"><span>Ваша зона: {Intl.DateTimeFormat().resolvedOptions().timeZone}</span><span>{now.toLocaleString('ru-RU')}</span><span>UTC: {now.toISOString().slice(0, 19).replace('T', ' ')}</span></aside>; }
function Home() { return <><section className="hero"><div><p className="eyebrow">Маленькие радости, большой вкус</p><h1>Счастье можно<br /><em>попробовать.</em></h1><p>Торты для важных событий и десерты для обычного вторника. Создаём вручную, с заботой о каждой детали.</p><div className="actions"><Link className="button" to="/catalog">Выбрать десерт ↗</Link><Link to="/designer">Создать свой торт →</Link></div><div className="hero-notes"><span>12 авторских десертов</span><span>Свежая выпечка каждый день</span></div></div><div className="hero-image"><img src="/static/images/dessert-cake.jpg" alt="Авторский торт нашей кондитерской"/><div className="image-label">С любовью к вашему празднику<span>Натурально. Нежно. Незабываемо.</span></div><span className="sparkle">✦</span></div></section><section className="features">{[['01', 'Выберите настроение', 'Шоколад, ягоды, нежный крем — найдите свой вкус.'], ['02', 'Добавьте свой штрих', 'Соберите индивидуальный торт в конструкторе.'], ['03', 'Мы обо всём позаботимся', 'Отследите приготовление и запланируйте доставку.']].map(([n, h, p]) => <article key={n}><span>{n}</span><h2>{h}</h2><p>{p}</p></article>)}</section><Catalog preview/></>; }
function Catalog({ preview = false }) {
    const [products, setProducts] = useState([]), [categories, setCategories] = useState([]), [query, setQuery] = useState(''), [category, setCategory] = useState(''), [sort, setSort] = useState('name'), [direction, setDirection] = useState('asc'), [error, setError] = useState(''), [loading, setLoading] = useState(true);
    useEffect(() => { api('/categories').then(setCategories).catch(e => setError(e.message)); }, []);
    useEffect(() => { const controller = new AbortController(); setLoading(true); const timer = setTimeout(() => api(`/products?${new URLSearchParams({ q: query, category, sort, direction })}`, { signal: controller.signal }).then(setProducts).catch(e => { if (e.name !== 'AbortError')
        setError(e.message); }).finally(() => { if (!controller.signal.aborted)
        setLoading(false); }), 200); return () => { clearTimeout(timer); controller.abort(); }; }, [query, category, sort, direction]);
    return <section><PageTitle eyebrow="Витрина вкуса" title={preview ? 'Любимые десерты' : 'Каталог десертов'}>{preview && <Link to="/catalog">Весь каталог →</Link>}</PageTitle>{!preview && <div className="filters"><Field label="Поиск"><input type="search" placeholder="Название десерта…" value={query} onChange={e => setQuery(e.target.value)} onKeyDown={e => { if (e.key === 'Escape')
        setQuery(''); }}/></Field><Field label="Категория"><select value={category} onChange={e => setCategory(e.target.value)}><option value="">Все десерты</option>{categories.map(c => <option key={c._id} value={c._id}>{c.name}</option>)}</select></Field><Field label="Сортировка"><select value={sort} onChange={e => setSort(e.target.value)}><option value="name">По названию</option><option value="price">По цене</option><option value="createdAt">По дате</option></select></Field><button onClick={() => setDirection(direction === 'asc' ? 'desc' : 'asc')}>{direction === 'asc' ? '↑ По возрастанию' : '↓ По убыванию'}</button></div>}{error && <p role="alert" className="error">{error}</p>}{loading ? <p role="status">Загружаем десерты…</p> : <><p className="muted">{products.length} десертов · цены в белорусских рублях</p><div className="product-grid">{(preview ? products.slice(0, 3) : products).map(p => <ProductCard key={p._id} product={p}/>)}</div>{!products.length && <Empty>Десерты не найдены. Попробуйте изменить поиск.</Empty>}</>}</section>;
}
const ProductCard = ({ product: p }) => <article className="product-card"><Link to={'/catalog/' + p._id} className="product-photo"><img loading="lazy" src={p.image} alt={p.name}/><span className="pill">{p.category?.name}</span></Link><div className="product-body"><div className="product-heading"><h2><Link to={'/catalog/' + p._id}>{p.name}</Link></h2><strong>{money(p.price)}</strong></div><p>{p.weight} г · {p.available ? 'Готовим для вас' : 'Временно недоступен'}</p><Link className="text-link" to={'/catalog/' + p._id}>Подробнее ↗</Link></div></article>;
function ProductDetail() { const { id } = useParams(); const [p, setP] = useState(null), [error, setError] = useState(''); useEffect(() => { api('/products/' + id).then(setP).catch(e => setError(e.message)); }, [id]); if (error)
    return <p role="alert" className="error">{error}</p>; if (!p)
    return <p>Загрузка…</p>; return <><Link to="/catalog">← Назад в каталог</Link><section className="detail"><img src={p.image} alt={p.name}/><div><p className="eyebrow">{p.category?.name}</p><h1>{p.name}</h1><p>{p.description}</p><p>{p.weight} г</p><h2>{money(p.price)}</h2><Link className="button" to={'/designer?product=' + p._id}>Заказать свой вариант</Link><DateStamp value={p.createdAt}/><DateStamp value={p.updatedAt} label="Изменено"/></div></section></>; }
function LoginRequired() { return <Empty>Для этого раздела <Link to="/login">войдите или зарегистрируйтесь</Link>.</Empty>; }
function Login() {
    const { config, reload, notify } = useApp();
    const navigate = useNavigate();
    const [register, setRegister] = useState(false), [error, setError] = useState(''), [busy, setBusy] = useState(false);
    const googleRef = useRef();
    useEffect(() => { if (!config.googleClientId)
        return; let cancelled = false; const script = document.createElement('script'); script.src = 'https://accounts.google.com/gsi/client'; script.async = true; script.onload = () => { if (cancelled)
        return; window.google.accounts.id.initialize({ client_id: config.googleClientId, callback: async (result) => { try {
            await api('/auth/google', { method: 'POST', body: { credential: result.credential } });
            await reload();
            navigate('/catalog');
        }
        catch (e) {
            setError(e.message);
        } } }); window.google.accounts.id.renderButton(googleRef.current, { theme: 'outline', size: 'large', text: 'signin_with' }); }; script.onerror = () => setError('Не удалось загрузить вход Google. Проверьте подключение.'); document.head.appendChild(script); return () => { cancelled = true; script.remove(); }; }, [config.googleClientId]);
    async function submit(e) { e.preventDefault(); setBusy(true); setError(''); const f = new FormData(e.currentTarget); try {
        await api('/auth/' + (register ? 'register' : 'login'), { method: 'POST', body: { username: f.get('username'), password: f.get('password') } });
        await reload();
        notify(register ? 'Аккаунт создан' : 'Добро пожаловать');
        navigate('/catalog');
    }
    catch (e) {
        setError(e.message);
    }
    finally {
        setBusy(false);
    } }
    return <section className="auth panel"><p className="eyebrow">Рады видеть вас</p><h1>{register ? 'Создать аккаунт' : 'Войти в кондитерскую'}</h1><form onSubmit={submit}><Field label="Логин"><input name="username" required minLength={3} maxLength={50} autoComplete="username" pattern="[\p{L}\p{N}_.@+\-]{3,50}"/></Field><Field label="Пароль (минимум 8 символов)"><input name="password" type="password" required minLength={8} maxLength={128} autoComplete={register ? 'new-password' : 'current-password'}/></Field>{error && <p role="alert" className="error">{error}</p>}<button className="primary" disabled={busy}>{busy ? 'Подождите…' : register ? 'Зарегистрироваться' : 'Войти'}</button></form><button className="link-button" onClick={() => setRegister(!register)}>{register ? 'Уже есть аккаунт? Войти' : 'Нет аккаунта? Зарегистрироваться'}</button>{config.googleClientId ? <div ref={googleRef}/> : <p className="muted">Вход через Google станет доступен после настройки GOOGLE_CLIENT_ID.</p>}</section>;
}
function CakeDesigner() {
    const { user, notify } = useApp();
    const navigate = useNavigate();
    const [products, setProducts] = useState([]), [product, setProduct] = useState(new URLSearchParams(location.search).get('product') || ''), [design, setDesign] = useState({ flavor: 'Шоколад', cream: 'Крем-чиз', weight: 1, decoration: '' }), [consult, setConsult] = useState(''), [busy, setBusy] = useState(false), [error, setError] = useState(''), [stage, setStage] = useState('');
    useEffect(() => { api('/products').then(rows => { setProducts(rows.filter(p => p.available)); setProduct(current => current || rows.find(p => p.available)?._id || ''); }).catch(e => setError(e.message)); }, []);
    function onCustomization(key, value) { setDesign(prev => ({ ...prev, [key]: value })); setConsult(''); }
    async function onCakeDesign() { try {
        setConsult((await api('/design/consult', { method: 'POST', body: { weight: design.weight } })).message);
    }
    catch (e) {
        setError(e.message);
    } }
    const onTasting = e => notify(e.target.checked ? 'Дегустация добавлена в заявку' : 'Дегустация отменена');
    function onDeliverySchedule(e) { e.currentTarget.setCustomValidity(new Date(e.currentTarget.value) < new Date() ? 'Выберите дату в будущем' : ''); }
    async function submit(e) { e.preventDefault(); const form = new FormData(e.currentTarget); setBusy(true); setError(''); try {
        setStage('Консультация');
        await api('/design/consult', { method: 'POST', body: { weight: design.weight } });
        setStage('Сохраняем дизайн');
        const order = await api('/orders', { method: 'POST', body: { customer: form.get('customer'), phone: form.get('phone'), address: form.get('address'), deliveryAt: new Date(form.get('deliveryAt')).toISOString(), readyAt: new Date(form.get('readyAt')).toISOString(), items: [{ product, quantity: 1 }], design, tasting: form.get('tasting') === 'on' } });
        setStage('Передаём в приготовление');
        await api('/orders/' + order._id, { method: 'PATCH', body: { status: 'preparing' } });
        localStorage.setItem('sweet-ready:' + order._id, order.readyAt);
        notify('Заказ передан в приготовление. Сообщим о готовности.');
        navigate('/orders');
    }
    catch (e) {
        setError(e.message);
    }
    finally {
        setBusy(false);
        setStage('');
    } }
    const selected = products.find(p => p._id === product);
    return <><PageTitle eyebrow="Ваш праздник, ваш десерт" title="Создайте свой торт"/><div className="designer"><section className="cake-preview panel"><div className={'cake-illustration flavor-' + design.flavor}><div className="cake-decoration">{design.decoration ? '✦ ✿ ✦' : '✦'}</div><div className="cake-top"/><div className="cake-layer"/><div className="cake-layer lower"/><div className="cake-plate"/></div><p className="eyebrow">Ручная работа · {design.weight} кг</p><h2>{design.flavor} + {design.cream}</h2><p>{design.decoration || 'Добавьте украшение по вашему вкусу'}</p><strong className="price">{selected ? money(selected.price * design.weight * 1000 / selected.weight) : '—'}</strong><p className="muted">Стоимость по весу выбранного десерта</p></section><section className="panel"><h2>Каждая деталь — ваша</h2>{!user && <p><Link to="/login">Войдите</Link>, чтобы оформить заказ.</p>}<form onSubmit={submit}><Field label="Основа из каталога"><select required value={product} onChange={e => setProduct(e.target.value)}>{products.map(p => <option key={p._id} value={p._id}>{p.name}</option>)}</select></Field><div className="form-grid"><Field label="Вкус"><select value={design.flavor} onChange={e => onCustomization('flavor', e.target.value)}>{['Шоколад', 'Ваниль', 'Клубника'].map(v => <option key={v}>{v}</option>)}</select></Field><Field label="Крем"><select value={design.cream} onChange={e => onCustomization('cream', e.target.value)}>{['Крем-чиз', 'Шоколадный', 'Сливочный'].map(v => <option key={v}>{v}</option>)}</select></Field></div><Field label={`Вес: ${design.weight} кг`}><input type="range" min="0.5" max="10" step="0.5" value={design.weight} onChange={e => onCustomization('weight', Number(e.target.value))}/></Field><Field label="Украшение и надпись"><input maxLength={200} value={design.decoration} placeholder="Ягоды, цветы, поздравление…" onChange={e => onCustomization('decoration', e.target.value)} onFocus={e => e.currentTarget.parentElement.classList.add('focused')} onBlur={e => e.currentTarget.parentElement.classList.remove('focused')}/></Field><button type="button" disabled={!user} onClick={onCakeDesign}>Получить консультацию</button>{consult && <p className="success">{consult}</p>}<hr /><Field label="Ваше имя"><input name="customer" required maxLength={100}/></Field><Field label="Телефон"><input name="phone" type="tel" placeholder="+375 (29) 123-45-67" required pattern="\+375 \(\d{2}\) \d{3}-\d{2}-\d{2}"/></Field><Field label="Адрес доставки"><input name="address" required minLength={5} maxLength={300}/></Field><div className="form-grid"><Field label="Готовность"><input name="readyAt" type="datetime-local" required onChange={onDeliverySchedule}/></Field><Field label="Доставка"><input name="deliveryAt" type="datetime-local" required onChange={onDeliverySchedule}/></Field></div><label className="check"><input type="checkbox" name="tasting" onChange={onTasting}/> Хочу предварительную дегустацию</label>{error && <p className="error" role="alert">{error}</p>}<button className="primary" disabled={!user || busy || !product}>{busy ? stage : 'Заказать торт →'}</button></form></section></div></>;
}
const RecipeBook = ({ recipes = [], onRecipeSearch = () => { }, onIngredientCheck = () => { }, query = '' }) => <section><div className="filters"><Field label="Найти рецепт"><input type="search" value={query} onChange={e => onRecipeSearch(e.target.value)} placeholder="Бисквит, крем, начинка…"/></Field></div><div className="recipe-grid">{recipes.map(r => <article className="panel" key={r._id}><span className="pill">{r.minutes} минут</span><h2>{r.name}</h2><p className="prewrap">{r.description}</p><ul>{r.ingredients.map((i, k) => <li key={k}>{i.ingredient?.name || 'Ингредиент удалён'} — {i.quantity} {i.ingredient?.unit}</li>)}</ul><button onClick={() => onIngredientCheck(r._id)}>Проверить ингредиенты</button><DateStamp value={r.updatedAt} label="Изменено"/></article>)}</div>{!recipes.length && <Empty>Рецепты не найдены</Empty>}</section>;
function Recipes() { const { notify } = useApp(); const [recipes, setRecipes] = useState([]), [query, setQuery] = useState(''), [error, setError] = useState(''), [check, setCheck] = useState([]); useEffect(() => { let active = true; api('/recipes?q=' + encodeURIComponent(query)).then(r => { if (active)
    setRecipes(r); }).catch(e => { if (active)
    setError(e.message); }); return () => { active = false; }; }, [query]); async function onIngredientCheck(recipeId) { try {
    setCheck(await api('/ingredients/check', { method: 'POST', body: { recipeId, portions: 1 } }));
    notify('Остатки на складе проверены');
}
catch (e) {
    setError(e.message);
} } return <><PageTitle eyebrow="Секреты нашей кухни" title="Книга рецептов"/>{error && <p role="alert" className="error">{error}</p>}<RecipeBook recipes={recipes} query={query} onRecipeSearch={setQuery} onIngredientCheck={onIngredientCheck}/>{check.length > 0 && <section className="panel"><h2>Хватит ли ингредиентов?</h2>{check.map(c => <p key={c.name} className={c.enough ? 'success' : 'error'}>{c.name}: нужно {c.required} {c.unit}, на складе {c.stock} — {c.enough ? 'достаточно' : 'недостаточно'}</p>)}</section>}<AIStudio /></>; }
function AIStudio() { const { user, config } = useApp(); const [text, setText] = useState(''), [mode, setMode] = useState('recipe'), [result, setResult] = useState(''), [error, setError] = useState(''), [busy, setBusy] = useState(false), [image, setImage] = useState(''); async function generate(e) { e.preventDefault(); setBusy(true); setError(''); try {
    setResult((await api('/ai/generate', { method: 'POST', body: { prompt: text, mode } })).text);
}
catch (e) {
    setError(e.message);
}
finally {
    setBusy(false);
} } async function recognize() { setBusy(true); setError(''); try {
    const data = await api('/ai/recognize', { method: 'POST', body: { image } });
    setResult([...data.guesses.map(i => i.label), ...data.labels.map(i => `${i.description}: ${Math.round(i.score * 100)}%`)].join('\n'));
}
catch (e) {
    setError(e.message);
}
finally {
    setBusy(false);
} } return <section className="panel ai-studio"><p className="eyebrow">Вдохновение с AI</p><h2>Помощник кондитера</h2><p className="muted">OpenAI: {config.ai.openai ? 'подключён' : 'нужен API-ключ'} · Google Vision: {config.ai.vision ? 'подключён' : 'нужен API-ключ'}</p><form onSubmit={generate}><Field label="Что создаём?"><select value={mode} onChange={e => setMode(e.target.value)}><option value="recipe">Рецепт</option><option value="description">Описание для каталога</option></select></Field><Field label="Ваш запрос"><textarea minLength={5} maxLength={1500} required value={text} onChange={e => setText(e.target.value)} placeholder="Шоколадный торт с малиной на 8 порций…"/></Field><button className="primary" disabled={!user || busy}>Сгенерировать</button></form><hr /><ImageDrop disabled={!user || busy} onUpload={setImage}/>{image && <img className="thumbnail" src={image} alt="Загруженный десерт"/>}<button disabled={!image || busy} onClick={recognize}>Распознать в Google Vision</button>{busy && <p role="status">Обрабатываем запрос…</p>}{error && <p role="alert" className="error">{error}</p>}{result && <div className="ai-result prewrap">{result}</div>}</section>; }
class OrderManager extends Component {
    state = { orders: [], notifications: [], error: '', now: Date.now(), editing: null, busy: false };
    mounted = false;
    timer = null;
    componentDidMount() { this.mounted = true; this.load(); document.addEventListener('visibilitychange', this.onVisibility); }
    componentWillUnmount() { this.mounted = false; clearTimeout(this.timer); document.removeEventListener('visibilitychange', this.onVisibility); }
    onVisibility = () => { if (!document.hidden) {
        clearTimeout(this.timer);
        this.load();
    } };
    load = async () => { clearTimeout(this.timer); try {
        const [orders, notifications] = await Promise.all([api('/orders'), api('/notifications')]);
        if (!this.mounted)
            return;
        const active = new Set(orders.filter(o => o.status === 'preparing').map(o => o._id));
        for (let i = localStorage.length - 1; i >= 0; i--) {
            const key = localStorage.key(i);
            if (key.startsWith('sweet-ready:') && !active.has(key.slice(12)))
                localStorage.removeItem(key);
        }
        orders.filter(o => o.status === 'preparing').forEach(o => localStorage.setItem('sweet-ready:' + o._id, o.readyAt));
        this.setState({ orders, notifications, error: '', now: Date.now() });
        for (const note of notifications.filter(n => !n.read)) {
            const key = 'sweet-notified:' + note._id;
            if (!localStorage.getItem(key)) {
                this.props.notify(note.message);
                localStorage.setItem(key, 'yes');
            }
        }
    }
    catch (e) {
        if (this.mounted)
            this.setState({ error: e.message });
    }
    finally {
        if (this.mounted) {
            const deadlines = this.state.orders.filter(o => o.status === 'preparing').map(o => new Date(localStorage.getItem('sweet-ready:' + o._id) || o.readyAt).getTime());
            const delay = deadlines.length ? Math.max(1000, Math.min(10000, Math.min(...deadlines) - Date.now())) : 10000;
            this.timer = setTimeout(this.load, delay);
        }
    } };
    onOrderManage = async (id, body) => { this.setState({ busy: true }); try {
        await api('/orders/' + id, { method: 'PATCH', body });
        this.props.notify('Заказ обновлён');
        await this.load();
    }
    catch (e) {
        if (this.mounted)
            this.setState({ error: e.message });
    }
    finally {
        if (this.mounted)
            this.setState({ busy: false });
    } };
    onDeliverySchedule = async (e) => { e.preventDefault(); const f = new FormData(e.currentTarget); await this.onOrderManage(this.state.editing._id, { address: f.get('address'), deliveryAt: new Date(f.get('deliveryAt')).toISOString() }); this.setState({ editing: null }); };
    onDelete = async (id) => { if (!confirm('Удалить заказ?'))
        return; try {
        await api('/orders/' + id, { method: 'DELETE' });
        await this.load();
    }
    catch (e) {
        this.setState({ error: e.message });
    } };
    render() { return <><PageTitle eyebrow="От замысла до доставки" title="Мои заказы"><Link className="button" to="/designer">Новый заказ +</Link></PageTitle>{this.state.error && <p className="error" role="alert">{this.state.error}</p>}{this.state.notifications.some(n => !n.read) && <section className="panel notifications"><h2>Уведомления</h2>{this.state.notifications.filter(n => !n.read).map(n => <div key={n._id}><span>{n.message}</span><button onClick={async () => { try {
        await api('/notifications/' + n._id, { method: 'PATCH' });
        await this.load();
    }
    catch (e) {
        this.setState({ error: e.message });
    } }}>Прочитано</button></div>)}</section>}{this.state.editing && <section className="panel"><h2>Изменить доставку</h2><form onSubmit={this.onDeliverySchedule}><Field label="Адрес"><input name="address" defaultValue={this.state.editing.address} minLength={5} maxLength={300} required/></Field><Field label="Время доставки"><input type="datetime-local" name="deliveryAt" defaultValue={localDate(this.state.editing.deliveryAt)} required/></Field><button disabled={this.state.busy} className="primary">Сохранить доставку</button><button type="button" onClick={() => this.setState({ editing: null })}>Отмена</button></form></section>}<div className="orders">{this.state.orders.map(o => <article className="panel" key={o._id}><div className="row"><h2>Заказ №{o._id.slice(-6)}</h2><span className={'status status-' + o.status}>{statuses[o.status]}</span></div><div className="order-steps">{['consultation', 'design', 'preparing', 'ready', 'delivering', 'completed'].map(s => <span key={s} className={s === o.status ? 'current' : ''}>{statuses[s]}</span>)}</div><p>{o.customer} · {o.phone}</p><p>{o.address}</p>{o.items.map((i, k) => <p key={k}>{i.name} × {i.quantity} · {money(i.price * i.quantity)}</p>)}{o.design && <p>{o.design.flavor}, {o.design.cream}, {o.design.weight} кг. {o.design.decoration}</p>}<p>{o.tasting ? 'С дегустацией' : 'Без дегустации'} · {o.paid ? 'Оплачен' : 'Ожидает оплаты'}</p><strong>{money(o.total)}</strong><DateStamp value={o.createdAt}/><DateStamp value={o.updatedAt} label="Изменено"/><DateStamp value={o.readyAt} label="Готовность"/><DateStamp value={o.deliveryAt} label="Доставка"/>{o.status === 'preparing' && <p className="success">До готовности: {Math.max(0, Math.ceil((new Date(o.readyAt) - this.state.now) / 60000))} мин.</p>}<div className="actions">{nextStatus[o.status] && <button disabled={this.state.busy} onClick={() => this.onOrderManage(o._id, { status: nextStatus[o.status] })}>{statuses[nextStatus[o.status]]} →</button>}<button disabled={this.state.busy} onClick={() => this.onOrderManage(o._id, { paid: !o.paid })}>{o.paid ? 'Снять отметку оплаты' : 'Отметить оплату'}</button><button onClick={() => this.setState({ editing: o })}>Доставка</button>{!['completed', 'cancelled'].includes(o.status) && <button onClick={() => this.onOrderManage(o._id, { status: 'cancelled' })}>Отменить заказ</button>}<button className="danger" onClick={() => this.onDelete(o._id)}>Удалить</button></div></article>)}</div>{!this.state.orders.length && <Empty>Ваш первый десерт ещё впереди. <Link to="/designer">Создать заказ →</Link></Empty>}</>; }
}
function localDate(iso) { const date = new Date(iso); return new Date(date - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16); }
const labels = { products: 'Десерты', categories: 'Категории', ingredients: 'Ингредиенты', recipes: 'Рецепты' };
const defaults = { products: { name: '', category: '', price: 0, cost: 0, description: '', weight: 500, available: true, image: '/static/images/dessert-cake.jpg' }, categories: { name: '', description: '' }, ingredients: { name: '', unit: 'г', stock: 0, cost: 0 }, recipes: { name: '', description: '', minutes: 60, ingredients: [] } };
function Manage() {
    const { notify } = useApp();
    const [resource, setResource] = useState('products'), [rows, setRows] = useState([]), [categories, setCategories] = useState([]), [ingredients, setIngredients] = useState([]), [editing, setEditing] = useState(null), [data, setData] = useState(null), [error, setError] = useState(''), [busy, setBusy] = useState(false), [progress, setProgress] = useState(0), [query, setQuery] = useState(''), [sort, setSort] = useState('name'), [direction, setDirection] = useState('asc');
    async function load() { try {
        const [r, c, i] = await Promise.all([api(`/${resource}?${new URLSearchParams({ q: query, sort, direction })}`), api('/categories'), api('/ingredients')]);
        setRows(r);
        setCategories(c);
        setIngredients(i);
    }
    catch (e) {
        setError(e.message);
    } }
    useEffect(() => { setData(null); setEditing(null); setError(''); load(); }, [resource, query, sort, direction]);
    const update = (key, value) => setData(prev => ({ ...prev, [key]: value }));
    function edit(row) { setEditing(row._id); const value = {}; for (const key of Object.keys(defaults[resource]))
        value[key] = key === 'category' ? row.category?._id : key === 'ingredients' ? row.ingredients.map(i => ({ ingredient: i.ingredient?._id, quantity: i.quantity })) : row[key]; setData(value); setError(''); }
    async function submit(e) { e.preventDefault(); setBusy(true); setError(''); try {
        await api('/' + resource + (editing ? '/' + editing : ''), { method: editing ? 'PUT' : 'POST', body: data });
        notify(editing ? 'Изменения сохранены' : 'Запись добавлена');
        setData(null);
        setEditing(null);
        await load();
    }
    catch (e) {
        setError(e.message);
    }
    finally {
        setBusy(false);
    } }
    async function remove(id) { if (!confirm('Удалить запись?'))
        return; try {
        await api('/' + resource + '/' + id, { method: 'DELETE' });
        notify('Запись удалена');
        await load();
    }
    catch (e) {
        setError(e.message);
    } }
    return <><PageTitle eyebrow="Рабочее место кондитера" title="Управление"><button className="primary" onClick={() => { setEditing(null); setData(structuredClone(defaults[resource])); setProgress(0); }}>Добавить запись +</button></PageTitle><div className="tabs" role="tablist">{Object.entries(labels).map(([key, label]) => <button key={key} role="tab" aria-selected={resource === key} onClick={() => setResource(key)}>{label}</button>)}</div><div className="filters"><Field label="Поиск записей"><input type="search" value={query} onChange={e => setQuery(e.target.value)}/></Field><Field label="Сортировка"><select value={sort} onChange={e => setSort(e.target.value)}><option value="name">Название</option><option value="createdAt">Дата создания</option><option value="updatedAt">Дата изменения</option></select></Field><button onClick={() => setDirection(direction === 'asc' ? 'desc' : 'asc')}>{direction === 'asc' ? '↑ Возрастание' : '↓ Убывание'}</button></div>{error && <p className="error" role="alert">{error}</p>}{data && <section className="panel editor"><h2>{editing ? 'Редактировать' : 'Добавить'}: {labels[resource].toLowerCase()}</h2><form onSubmit={submit}><Field label="Название"><input required maxLength={resource === 'categories' ? 80 : 100} value={data.name} onChange={e => update('name', e.target.value)}/></Field>{'description' in data && <Field label="Описание"><textarea required={resource !== 'categories'} maxLength={resource === 'recipes' ? 5000 : resource === 'categories' ? 2000 : 3000} value={data.description} onChange={e => update('description', e.target.value)}/></Field>}{resource === 'products' && <><Field label="Категория"><select required value={data.category} onChange={e => update('category', e.target.value)}><option value="">Выберите категорию</option>{categories.map(c => <option key={c._id} value={c._id}>{c.name}</option>)}</select></Field><div className="form-grid">{[['price', 'Цена, BYN'], ['cost', 'Себестоимость, BYN'], ['weight', 'Вес, г']].map(([key, label]) => <Field key={key} label={label}><input required type="number" min={key === 'weight' ? 1 : 0} max={key === 'weight' ? 20000 : 100000000} step={key === 'weight' ? 1 : 0.01} value={data[key]} onChange={e => update(key, Number(e.target.value))}/></Field>)}</div><label className="check"><input type="checkbox" checked={data.available} onChange={e => update('available', e.target.checked)}/> Доступен для заказа</label><Field label="Фото готового изделия (JPEG, PNG, WebP до 5 МБ)"><input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={async (e) => { const file = e.target.files[0]; if (!file)
        return; setBusy(true); setProgress(0); try {
        update('image', await uploadImage(file, setProgress));
    }
    catch (e) {
        setError(e.message);
    }
    finally {
        setBusy(false);
    } }}/></Field><progress max="100" value={progress} aria-label="Прогресс загрузки"/><span> {progress}%</span><img className="thumbnail" src={data.image} alt="Фото десерта"/></>}{resource === 'ingredients' && <><Field label="Единица измерения"><select value={data.unit} onChange={e => update('unit', e.target.value)}>{['г', 'мл', 'шт'].map(unit => <option key={unit}>{unit}</option>)}</select></Field>{[['stock', 'Количество на складе'], ['cost', 'Цена за единицу, BYN']].map(([key, label]) => <Field key={key} label={label}><input type="number" required min="0" max="100000000" step="0.001" value={data[key]} onChange={e => update(key, Number(e.target.value))}/></Field>)}</>}{resource === 'recipes' && <><Field label="Время приготовления, мин"><input type="number" required min="1" max="1440" value={data.minutes} onChange={e => update('minutes', Number(e.target.value))}/></Field><h3>Ингредиенты</h3>{data.ingredients.map((row, index) => <div className="ingredient-row" key={index}><select aria-label="Ингредиент" required value={row.ingredient} onChange={e => update('ingredients', data.ingredients.map((r, i) => i === index ? { ...r, ingredient: e.target.value } : r))}><option value="">Выберите</option>{ingredients.map(i => <option key={i._id} value={i._id}>{i.name} ({i.unit})</option>)}</select><input aria-label="Количество" type="number" min="0.01" step="0.01" max="100000" required value={row.quantity} onChange={e => update('ingredients', data.ingredients.map((r, i) => i === index ? { ...r, quantity: Number(e.target.value) } : r))}/><button type="button" onClick={() => update('ingredients', data.ingredients.filter((_, i) => i !== index))}>Убрать</button></div>)}<button type="button" onClick={() => update('ingredients', [...data.ingredients, { ingredient: '', quantity: 100 }])}>Добавить ингредиент</button></>}<div className="actions"><button className="primary" disabled={busy || resource === 'recipes' && !data.ingredients.length}>Сохранить</button><button type="button" onClick={() => { setData(null); setEditing(null); }}>Отмена</button></div></form></section>}<div className="table-wrap"><table><thead><tr><th>Название</th><th>Данные</th><th>Добавлено / изменено (ваша зона и UTC)</th><th>Действия</th></tr></thead><tbody>{rows.map(row => <tr key={row._id}><td>{row.name}</td><td>{resource === 'products' ? `${money(row.price)} / затраты ${money(row.cost)}` : resource === 'ingredients' ? `${row.stock} ${row.unit} · ${money(row.cost)}/${row.unit}` : resource === 'recipes' ? `${row.minutes} мин.` : row.description}</td><td><DateStamp value={row.createdAt}/><DateStamp value={row.updatedAt} label="Изменено"/></td><td><div className="actions"><button onClick={() => edit(row)}>Изменить</button><button className="danger" onClick={() => remove(row._id)}>Удалить</button></div></td></tr>)}</tbody></table></div>{!rows.length && <Empty>Записей нет</Empty>}</>;
}
function Finance() { const [data, setData] = useState(null), [error, setError] = useState(''); useEffect(() => { api('/finance').then(setData).catch(e => setError(e.message)); }, []); return <><PageTitle eyebrow="Коммерческий отдел" title="Финансовый обзор"/>{error && <p className="error">{error}</p>}{data && <><div className="metrics">{[['Выручка', data.revenue], ['Себестоимость', data.cost], ['Прибыль', data.profit], ['Ожидаем оплату', data.receivable]].map(([label, n]) => <article className="panel" key={label}><p>{label}</p><strong>{money(n)}</strong></article>)}</div><section className="panel"><h2>Прозрачная экономика</h2><p>Активных и завершённых заказов: {data.orders}. Выручка и себестоимость считаются по оплаченным заказам. Прибыль = выручка − себестоимость. Отменённые заказы исключены.</p><p>Цена и себестоимость фиксируются при оформлении. Для индивидуального торта стоимость пересчитывается пропорционально весу. Изменение каталога не меняет старые заказы.</p></section></>}</>; }
createRoot(document.getElementById('root')).render(<App />);
