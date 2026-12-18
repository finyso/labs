import { useEffect, useState } from 'react';
import { NavLink, Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { useTheme } from '../../context/ThemeContext.jsx';
import { useCart } from '../../context/CartContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import TimeZoneClock from '../TimeZoneClock.jsx';
import ErrorBoundary from '../ErrorBoundary.jsx';

const NAV = [
  { to: '/', label: 'Главная', end: true },
  { to: '/catalog', label: 'Каталог' },
  { to: '/suppliers', label: 'Поставщики' },
  { to: '/prices', label: 'Цены и закупки' },
  { to: '/assistant', label: 'AI-подбор' },
];

const navClass = ({ isActive }) => `nav__link ${isActive ? 'nav__link--active' : ''}`;

function Header() {
  const { user, isAuth, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { count } = useCart();
  const notify = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);

  // Закрываем мобильное меню при переходе на другую страницу
  useEffect(() => setMenuOpen(false), [location.pathname]);

  const handleLogout = async () => {
    await logout();
    notify('Вы вышли из аккаунта', 'info');
    navigate('/');
  };

  return (
    <header className="header">
      <div className="header__inner container">
        <Link to="/" className="logo" aria-label="АвтоМагазин — на главную">
          <span className="logo__mark" aria-hidden="true" />
          <span className="logo__text">
            Авто<strong>Магазин</strong>
          </span>
        </Link>

        <button
          type="button"
          className={`burger ${menuOpen ? 'burger--open' : ''}`}
          aria-expanded={menuOpen}
          aria-controls="main-nav"
          aria-label="Меню"
          onClick={() => setMenuOpen((o) => !o)}
        >
          <span />
        </button>

        <nav id="main-nav" className={`nav ${menuOpen ? 'nav--open' : ''}`} aria-label="Основная навигация">
          <ul className="nav__list">
            {NAV.map((item) => (
              <li key={item.to}>
                <NavLink to={item.to} end={item.end} className={navClass}>
                  {item.label}
                </NavLink>
              </li>
            ))}
          </ul>
          <div className="nav__tools">
            <NavLink to="/cart" className={({ isActive }) => `cart-link ${isActive ? 'cart-link--active' : ''}`}>
              Корзина
              {count > 0 && <span className="cart-link__badge">{count}</span>}
            </NavLink>
            <button
              type="button"
              className="theme-toggle"
              aria-label={theme === 'light' ? 'Включить тёмную тему' : 'Включить светлую тему'}
              onClick={toggleTheme}
            >
              <span className={`theme-toggle__icon theme-toggle__icon--${theme}`} aria-hidden="true" />
            </button>
            {isAuth ? (
              <div className="user-menu">
                {user.avatarUrl && <img className="user-menu__avatar" src={user.avatarUrl} alt="" referrerPolicy="no-referrer" />}
                <span className="user-menu__name" title={user.username}>
                  {user.displayName}
                </span>
                <button type="button" className="btn btn--small btn--ghost" onClick={handleLogout}>
                  Выйти
                </button>
              </div>
            ) : (
              <NavLink to="/login" className="btn btn--small btn--accent">
                Войти
              </NavLink>
            )}
          </div>
        </nav>
      </div>
      <div className="header__clock">
        <div className="container">
          <TimeZoneClock />
        </div>
      </div>
    </header>
  );
}

const Footer = () => (
  <footer className="footer">
    <div className="container footer__inner">
      <p>© {new Date().getFullYear()} АвтоМагазин — запчасти для автомобилей. ЛР4: React + Express + MongoDB.</p>
      <p className="muted">г. Минск, ул. Промышленная, 10 · +375 (29) 123-45-67</p>
    </div>
  </footer>
);

export default function Layout() {
  const notify = useToast();
  const location = useLocation();

  return (
    <>
      <a href="#main" className="skip-link">
        Перейти к содержимому
      </a>
      <Header />
      <main id="main" className="main container">
        <ErrorBoundary key={location.pathname} onError={(err) => notify(`Ошибка интерфейса: ${err.message}`, 'error')}>
          <Outlet />
        </ErrorBoundary>
      </main>
      <Footer />
    </>
  );
}
