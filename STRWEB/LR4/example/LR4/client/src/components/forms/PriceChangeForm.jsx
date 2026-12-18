import { api } from '../../api/client.js';
import { useForm } from '../../hooks/useForm.js';
import { validatePriceChange } from '../../utils/validators.js';
import { toDateInput, fromDateInput } from '../../utils/format.js';
import FormField from '../ui/FormField.jsx';

const toValues = (c) =>
  c
    ? {
        supplier: c.supplier?._id || c.supplier,
        part: c.part?._id || c.part,
        effectiveDate: toDateInput(c.effectiveDate),
        newPrice: String(c.newPrice),
        note: c.note || '',
      }
    : { supplier: '', part: '', effectiveDate: toDateInput(new Date(Date.now() + 7 * 864e5)), newPrice: '', note: '' };

// Уведомление поставщика об изменении цены: дата вступления в силу и новое значение
export default function PriceChangeForm({ change = null, suppliers = [], parts = [], onSaved = () => {}, onCancel = null }) {
  const { errors, submitting, formError, bind, handleSubmit, reset } = useForm(toValues(change), validatePriceChange);
  const editing = Boolean(change);

  const save = async (v) => {
    const body = { ...v, effectiveDate: fromDateInput(v.effectiveDate), newPrice: Number(v.newPrice) };
    const saved = editing ? await api.put(`/price-changes/${change._id}`, body) : await api.post('/price-changes', body);
    if (!editing) reset();
    onSaved(saved, editing);
  };

  return (
    <form className="form" onSubmit={handleSubmit(save)} noValidate>
      <div className="form__grid">
        <FormField label="Поставщик" name="supplier" error={errors.supplier} required>
          <select className="input" {...bind('supplier')}>
            <option value="">— выберите —</option>
            {suppliers.map((s) => (
              <option key={s._id} value={s._id}>
                {s.name}
              </option>
            ))}
          </select>
        </FormField>
        <FormField label="Деталь" name="part" error={errors.part} required>
          <select className="input" {...bind('part')}>
            <option value="">— выберите —</option>
            {parts.map((p) => (
              <option key={p._id} value={p._id}>
                {p.article} — {p.name}
              </option>
            ))}
          </select>
        </FormField>
        <FormField label="Дата вступления в силу" name="effectiveDate" error={errors.effectiveDate} required>
          <input className="input" type="date" {...bind('effectiveDate')} />
        </FormField>
        <FormField label="Новая цена, BYN" name="newPrice" error={errors.newPrice} required>
          <input className="input" type="number" min="0.01" step="0.01" {...bind('newPrice')} />
        </FormField>
        <FormField label="Комментарий" name="note" error={errors.note} className="form__wide">
          <input className="input" {...bind('note')} maxLength={300} />
        </FormField>
      </div>
      {formError && (
        <p className="alert alert--error" role="alert">
          {formError}
        </p>
      )}
      <div className="actions">
        <button type="submit" className="btn btn--accent" disabled={submitting}>
          {submitting ? 'Сохранение…' : editing ? 'Сохранить' : 'Добавить изменение цены'}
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
