import { api } from '../../api/client.js';
import { useForm } from '../../hooks/useForm.js';
import { validatePurchase } from '../../utils/validators.js';
import { toDateInput, fromDateInput, formatMoney } from '../../utils/format.js';
import FormField from '../ui/FormField.jsx';

const toValues = (p, defaults) =>
  p
    ? {
        supplier: p.supplier?._id || p.supplier,
        part: p.part?._id || p.part,
        purchaseDate: toDateInput(p.purchaseDate),
        quantity: String(p.quantity),
        unitPrice: String(p.unitPrice),
      }
    : { supplier: defaults.supplier || '', part: defaults.part || '', purchaseDate: toDateInput(), quantity: '1', unitPrice: '' };

// Факт покупки деталей у поставщика: обязательны дата покупки и количество
export default function PurchaseForm({ purchase = null, suppliers = [], parts = [], defaults = {}, onSaved = () => {}, onCancel = null }) {
  const { values, errors, submitting, formError, bind, handleSubmit, reset } = useForm(toValues(purchase, defaults), validatePurchase);
  const editing = Boolean(purchase);
  const total = Number(values.quantity) * Number(values.unitPrice);

  const save = async (v) => {
    const body = { ...v, purchaseDate: fromDateInput(v.purchaseDate), quantity: Number(v.quantity), unitPrice: Number(v.unitPrice) };
    const saved = editing ? await api.put(`/purchases/${purchase._id}`, body) : await api.post('/purchases', body);
    if (!editing) reset(toValues(null, defaults));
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
        <FormField label="Дата покупки" name="purchaseDate" error={errors.purchaseDate} required>
          <input className="input" type="date" max={toDateInput()} {...bind('purchaseDate')} />
        </FormField>
        <FormField label="Количество, шт." name="quantity" error={errors.quantity} required>
          <input className="input" type="number" min="1" step="1" {...bind('quantity')} />
        </FormField>
        <FormField label="Закупочная цена за шт., BYN" name="unitPrice" error={errors.unitPrice} required>
          <input className="input" type="number" min="0.01" step="0.01" {...bind('unitPrice')} />
        </FormField>
        <div className="form__summary">
          Сумма: <strong>{Number.isFinite(total) && total > 0 ? formatMoney(total) : '—'}</strong>
        </div>
      </div>
      {formError && (
        <p className="alert alert--error" role="alert">
          {formError}
        </p>
      )}
      <div className="actions">
        <button type="submit" className="btn btn--accent" disabled={submitting}>
          {submitting ? 'Сохранение…' : editing ? 'Сохранить' : 'Добавить закупку'}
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
