import { Link } from 'react-router-dom';
import { formatMoney } from '../utils/format.js';
import { StatusBadge, stockStatus } from './ui/Misc.jsx';

const PLACEHOLDER = '/img/parts/placeholder.svg';

// Карточка детали — презентационный компонент (стрелочная функция). Hover-эффекты — в CSS.
const PartCard = ({ part, onAddToCart = null, showActions = true, highlight = '' }) => {
  const available = Math.max(0, (part.stock ?? 0) - (part.reserved ?? 0));

  // onError: если картинка не загрузилась — подставляем заглушку (без бесконечного цикла)
  const handleImageError = (e) => {
    if (!e.currentTarget.src.endsWith(PLACEHOLDER)) e.currentTarget.src = PLACEHOLDER;
  };

  return (
    <article className={`part-card ${highlight ? 'part-card--highlight' : ''}`}>
      <div className="part-card__media">
        <img src={part.imageUrl || PLACEHOLDER} alt="" loading="lazy" onError={handleImageError} />
        <span className="part-card__category">{part.category}</span>
      </div>
      <div className="part-card__body">
        <p className="part-card__article">{part.article}</p>
        <h3 className="part-card__title">
          <Link to={`/catalog/${part._id}`} className="part-card__link">
            {part.name}
          </Link>
        </h3>
        {part.manufacturer && <p className="part-card__maker">{part.manufacturer}</p>}
        {highlight && <p className="part-card__note">{highlight}</p>}
      </div>
      <footer className="part-card__footer">
        <span className="part-card__price">{formatMoney(part.price)}</span>
        <StatusBadge status={stockStatus(available)} text={available > 0 ? `${available} шт.` : undefined} />
        {showActions && onAddToCart && (
          <button
            type="button"
            className="btn btn--accent btn--small part-card__cart"
            disabled={available <= 0}
            onClick={() => onAddToCart(part)}
          >
            В корзину
          </button>
        )}
      </footer>
    </article>
  );
};

export default PartCard;
