import { CATEGORIES, ARTICLE_HINT } from '@shared/rules.js';
import { api } from '../../api/client.js';
import { useForm } from '../../hooks/useForm.js';
import { validatePart } from '../../utils/validators.js';
import FormField from '../ui/FormField.jsx';

const EMPTY = { name: '', article: '', price: '', category: '', manufacturer: '', stock: '0', tags: '', imageUrl: '', description: '' };

const toValues = (part) =>
  part
    ? {
        name: part.name,
        article: part.article,
        price: String(part.price),
        category: part.category,
        manufacturer: part.manufacturer || '',
        stock: String(part.stock ?? 0),
        tags: (part.tags || []).join(', '),
        imageUrl: part.imageUrl || '',
        description: part.description || '',
      }
    : EMPTY;

/**
 * Форма детали (создание/редактирование). Проп onPartAdd(part) — обработчик из варианта 7,
 * вызывается после успешного сохранения на сервере.
 */
export default function PartForm({ part = null, onPartAdd = () => {}, onCancel = null }) {
  const { values, errors, submitting, formError, bind, handleSubmit, reset } = useForm(toValues(part), validatePart);
  const editing = Boolean(part);

  const save = async (v) => {
    const body = { ...v, article: v.article.trim().toUpperCase(), price: Number(v.price), stock: Number(v.stock || 0) };
    const saved = editing ? await api.put(`/parts/${part._id}`, body) : await api.post('/parts', body);
    if (!editing) reset();
    onPartAdd(saved, editing);
  };

  return (
    <form className="form" onSubmit={handleSubmit(save)} noValidate>
      <div className="form__grid">
        <FormField label="Название" name="name" error={errors.name} required>
          <input className="input" {...bind('name')} maxLength={120} autoComplete="off" />
        </FormField>
        <FormField label="Артикул" name="article" error={errors.article} hint={ARTICLE_HINT} required>
          <input className="input mono" {...bind('article')} maxLength={20} autoComplete="off" />
        </FormField>
        <FormField label="Цена, BYN" name="price" error={errors.price} required>
          <input className="input" type="number" step="0.01" min="0.01" {...bind('price')} />
        </FormField>
        <FormField label="Категория" name="category" error={errors.category} required>
          <select className="input" {...bind('category')}>
            <option value="">— выберите —</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </FormField>
        <FormField label="Производитель" name="manufacturer" error={errors.manufacturer}>
          <input className="input" {...bind('manufacturer')} maxLength={60} />
        </FormField>
        <FormField label="Остаток на складе" name="stock" error={errors.stock}>
          <input className="input" type="number" step="1" min="0" {...bind('stock')} />
        </FormField>
        <FormField label="Теги (через запятую, англ.)" name="tags" error={errors.tags} hint="Используются для сопоставления с распознаванием фото">
          <input className="input" {...bind('tags')} placeholder="brake, brake pad" />
        </FormField>
        <FormField label="Изображение (URL)" name="imageUrl" error={errors.imageUrl}>
          <input className="input" {...bind('imageUrl')} placeholder="/img/parts/brake.svg" />
        </FormField>
      </div>
      <FormField label="Описание" name="description" error={errors.description} hint={`${values.description.length}/2000`}>
        <textarea className="input" rows={3} {...bind('description')} maxLength={2000} />
      </FormField>
      {formError && (
        <p className="alert alert--error" role="alert">
          {formError}
        </p>
      )}
      <div className="actions">
        <button type="submit" className="btn btn--accent" disabled={submitting}>
          {submitting ? 'Сохранение…' : editing ? 'Сохранить изменения' : 'Добавить деталь'}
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
