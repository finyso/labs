import { Link } from 'react-router-dom';

const NotFoundPage = () => (
  <section className="not-found">
    <p className="not-found__code">404</p>
    <h1 className="page-title">Страница не найдена</h1>
    <Link to="/" className="btn">
      На главную
    </Link>
  </section>
);

export default NotFoundPage;
