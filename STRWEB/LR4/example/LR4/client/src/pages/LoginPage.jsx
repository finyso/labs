import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useForm } from '../hooks/useForm.js';
import { validateLogin } from '../utils/validators.js';
import FormField from '../components/ui/FormField.jsx';

const OAUTH_ERRORS = {
  google_disabled: 'Вход через Google не настроен на сервере (нет GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET в server/.env).',
  google_failed: 'Не удалось войти через Google. Попробуйте ещё раз.',
};

export default function LoginPage() {
  const { login, providers, isAuth, user } = useAuth();
  const notify = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();
  const { errors, submitting, formError, bind, handleSubmit } = useForm({ username: '', password: '' }, validateLogin);
  const oauthError = OAUTH_ERRORS[params.get('error')];

  const onLogin = async (values) => {
    const u = await login(values);
    notify(`Добро пожаловать, ${u.displayName}!`, 'success');
    navigate(location.state?.from || '/', { replace: true });
  };

  if (isAuth) {
    return (
      <section className="auth-card">
        <h1 className="page-title">Вход</h1>
        <p>
          Вы уже вошли как <strong>{user.displayName}</strong>. <Link to="/">На главную</Link>
        </p>
      </section>
    );
  }

  return (
    <section className="auth-card">
      <h1 className="page-title">Вход</h1>
      {oauthError && <p className="alert alert--warning">{oauthError}</p>}
      <form className="form" onSubmit={handleSubmit(onLogin)} noValidate>
        <FormField label="Логин" name="username" error={errors.username} required>
          <input className="input" autoComplete="username" {...bind('username')} />
        </FormField>
        <FormField label="Пароль" name="password" error={errors.password} required>
          <input className="input" type="password" autoComplete="current-password" {...bind('password')} />
        </FormField>
        {formError && (
          <p className="alert alert--error" role="alert">
            {formError}
          </p>
        )}
        <button type="submit" className="btn btn--accent btn--block" disabled={submitting}>
          {submitting ? 'Входим…' : 'Войти'}
        </button>
      </form>
      <div className="auth-card__divider">или</div>
      {providers.google ? (
        <a className="btn btn--google btn--block" href="/api/auth/google">
          <span className="google-mark" aria-hidden="true" />
          Войти через Google
        </a>
      ) : (
        <p className="muted small">Вход через Google станет доступен после настройки OAuth-ключей на сервере.</p>
      )}
      <p className="auth-card__foot">
        Нет аккаунта? <Link to="/register">Зарегистрируйтесь</Link>
      </p>
    </section>
  );
}
