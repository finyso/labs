import { PHONE_HINT } from '@shared/rules.js';
import { api } from '../../api/client.js';
import { useForm } from '../../hooks/useForm.js';
import { validateSupplier } from '../../utils/validators.js';
import FormField from '../ui/FormField.jsx';

const EMPTY = { name: '', address: '', phone: '', email: '', rating: '3', isActive: true };

const toValues = (s) =>
  s ? { name: s.name, address: s.address, phone: s.phone, email: s.email || '', rating: String(s.rating ?? 3), isActive: s.isActive } : EMPTY;

// Автоподстановка маски телефона +375 (XX) XXX-XX-XX по мере ввода цифр
function formatPhone(raw) {
  let d = raw.replace(/\D/g, '');
  if (d.startsWith('375')) d = d.slice(3);
  d = d.slice(0, 9);
  let out = '+375';
  if (d.length) out += ` (${d.slice(0, 2)}`;
  if (d.length >= 2) out += ')';
  if (d.length > 2) out += ` ${d.slice(2, 5)}`;
  if (d.length > 5) out += `-${d.slice(5, 7)}`;
  if (d.length > 7) out += `-${d.slice(7, 9)}`;
  return out;
}

export default function SupplierForm({ supplier = null, onSaved = () => {}, onCancel = null }) {
  const { values, errors, submitting, formError, bind, handleSubmit, reset, setValues } = useForm(toValues(supplier), validateSupplier);
  const editing = Boolean(supplier);

  const save = async (v) => {
    const body = { ...v, rating: Number(v.rating), email: v.email.trim() || undefined };
    const saved = editing ? await api.put(`/suppliers/${supplier._id}`, body) : await api.post('/suppliers', body);
    if (!editing) reset();
    onSaved(saved, editing);
  };

  const phoneProps = bind('phone');

  return (
    <form className="form" onSubmit={handleSubmit(save)} noValidate>
      <div className="form__grid">
        <FormField label="Название" name="name" error={errors.name} required>
          <input className="input" {...bind('name')} maxLength={100} />
        </FormField>
        <FormField label="Телефон" name="phone" error={errors.phone} hint={PHONE_HINT} required>
          <input
            className="input mono"
            type="tel"
            {...phoneProps}
            placeholder="+375 (29) 123-45-67"
            onChange={(e) => setValues({ ...values, phone: formatPhone(e.target.value) })}
          />
        </FormField>
        <FormField label="Адрес" name="address" error={errors.address} required className="form__wide">
          <input className="input" {...bind('address')} maxLength={200} />
        </FormField>
        <FormField label="E-mail" name="email" error={errors.email}>
          <input className="input" type="email" {...bind('email')} />
        </FormField>
        <FormField label="Рейтинг" name="rating" error={errors.rating}>
          <select className="input" {...bind('rating')}>
            {[5, 4, 3, 2, 1].map((r) => (
              <option key={r} value={r}>
                {'★'.repeat(r)} ({r})
              </option>
            ))}
          </select>
        </FormField>
      </div>
      <label className="checkbox">
        <input type="checkbox" name="isActive" checked={values.isActive} onChange={bind('isActive').onChange} />
        Активный поставщик
      </label>
      {formError && (
        <p className="alert alert--error" role="alert">
          {formError}
        </p>
      )}
      <div className="actions">
        <button type="submit" className="btn btn--accent" disabled={submitting}>
          {submitting ? 'Сохранение…' : editing ? 'Сохранить' : 'Добавить поставщика'}
        </button>
        {onCancel && (
          <button type="button" className="btn btn--ghost" onClick={onCancel}>
            Отмена
          </button>
        )}
      </div>
    </form>
  );
}
