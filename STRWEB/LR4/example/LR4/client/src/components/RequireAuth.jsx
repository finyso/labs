import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { Loader } from './ui/Misc.jsx';

// Обёртка для маршрутов, доступных только авторизованным (корзина/заказ, AI-подбор)
export default function RequireAuth({ children }) {
  const { isAuth, loading } = useAuth();
  const location = useLocation();
  if (loading) return <Loader text="Проверяем авторизацию…" />;
  if (!isAuth) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return children;
}
