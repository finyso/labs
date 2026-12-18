// Презентационный компонент (стрелочная функция): подпись, поле, подсказка и ошибка.
const FormField = ({ label, name, error, hint, required = false, children, className = '' }) => (
  <div className={`field ${error ? 'field--invalid' : ''} ${className}`.trim()}>
    <label className="field__label" htmlFor={name}>
      {label}
      {required && <span className="field__required" aria-hidden="true"> *</span>}
    </label>
    {children}
    {hint && !error && <small className="field__hint">{hint}</small>}
    {error && (
      <small className="field__error" id={`${name}-error`} role="alert">
        {error}
      </small>
    )}
  </div>
);

export default FormField;
