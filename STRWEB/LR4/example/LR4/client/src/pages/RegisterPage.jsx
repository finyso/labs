import { Link, useNavigate } from 'react-router-dom';
import { USERNAME_HINT, PASSWORD_HINT } from '@shared/rules.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useForm } from '../hooks/useForm.js';
import { validateRegister } from '../utils/validators.js';
import FormField from '../components/ui/FormField.jsx';

export default function RegisterPage() {
  const { register } = useAuth();
  const notify = useToast();
  const navigate = useNavigate();
  const { errors, submitting, formError, bind, handleSubmit } = useForm(
    { username: '', displayName: '', email: '', password: '', password2: '' },
    validateRegister,
  );

  const onRegister = async (values) => {
    const u = await register(values);
    notify(`Аккаунт ${u.username} создан`, 'success');
    navigate('/');
  };

  return (
    <section className="auth-card">
      <h1 className="page-title">Регистрация</h1>
      <form className="form" onSubmit={handleSubmit(onRegister)} noValidate>
        <FormField label="Логин" name="username" error={errors.username} hint={USERNAME_HINT} required>
          <input className="input" autoComplete="username" {...bind('username')} />
        </FormField>
        <FormField label="Имя" name="displayName" error={errors.displayName}>
          <input className="input" autoComplete="name" maxLength={80} {...bind('displayName')} />
        </FormField>
        <FormField label="E-mail" name="email" error={errors.email}>
          <input className="input" type="email" autoComplete="email" {...bind('email')} />
        </FormField>
        <FormField label="Пароль" name="password" error={errors.password} hint={PASSWORD_HINT} required>
          <input className="input" type="password" autoComplete="new-password" {...bind('password')} />
        </FormField>
        <FormField label="Повторите пароль" name="password2" error={errors.password2} required>
          <input className="input" type="password" autoComplete="new-password" {...bind('password2')} />
        </FormField>
        {formError && (
          <p className="alert alert--error" role="alert">
            {formError}
          </p>
        )}
        <button type="submit" className="btn btn--accent btn--block" disabled={submitting}>
          {submitting ? 'Создаём…' : 'Зарегистрироваться'}
        </button>
      </form>
      <p className="auth-card__foot">
        Уже есть аккаунт? <Link to="/login">Войти</Link>
      </p>
    </section>
  );
}
