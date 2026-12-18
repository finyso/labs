import { useState } from 'react';

/**
 * Состояние формы + клиентская валидация. Ошибка поля показывается после onBlur
 * или попытки отправки; ошибки сервера (ApiError.errors) подставляются под соответствующие поля.
 */
export function useForm(initialValues, validate) {
  const [values, setValues] = useState(initialValues);
  const [errors, setErrors] = useState({});
  const [touched, setTouched] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    const next = { ...values, [name]: type === 'checkbox' ? checked : value };
    setValues(next);
    if (touched[name]) setErrors((prev) => ({ ...prev, [name]: validate(next)[name] }));
  };

  const handleBlur = (e) => {
    const { name } = e.target;
    setTouched((t) => ({ ...t, [name]: true }));
    setErrors((prev) => ({ ...prev, [name]: validate(values)[name] }));
  };

  const handleSubmit = (onValid) => async (e) => {
    e.preventDefault();
    const found = validate(values);
    setErrors(found);
    setTouched(Object.fromEntries(Object.keys(values).map((k) => [k, true])));
    setFormError('');
    if (Object.keys(found).length) {
      setFormError('Исправьте ошибки в форме');
      return;
    }
    setSubmitting(true);
    try {
      await onValid(values);
    } catch (err) {
      setErrors(err.errors || {});
      setFormError(err.message || 'Не удалось сохранить');
    } finally {
      setSubmitting(false);
    }
  };

  const reset = (next = initialValues) => {
    setValues(next);
    setErrors({});
    setTouched({});
    setFormError('');
  };

  // Общие пропсы для input/select/textarea
  const bind = (name) => ({
    id: name,
    name,
    value: values[name] ?? '',
    onChange: handleChange,
    onBlur: handleBlur,
    'aria-invalid': Boolean(errors[name]) || undefined,
    'aria-describedby': errors[name] ? `${name}-error` : undefined,
  });

  return { values, errors, submitting, formError, bind, handleSubmit, reset, setValues };
}
