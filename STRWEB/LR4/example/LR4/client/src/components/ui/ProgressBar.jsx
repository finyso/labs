// Progress bar для загрузки изображений и каталога. percent = null — неопределённый прогресс.
const ProgressBar = ({ percent = 0, label = 'Прогресс', status = 'active' }) => {
  const indeterminate = percent === null;
  const value = indeterminate ? undefined : Math.min(100, Math.max(0, percent));
  return (
    <div className={`progress progress--${status} ${indeterminate ? 'progress--indeterminate' : ''}`}>
      <div
        className="progress__track"
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={value}
      >
        <div className="progress__fill" style={{ '--progress': `${value ?? 35}%` }} />
      </div>
      <span className="progress__value">{indeterminate ? '…' : `${value}%`}</span>
    </div>
  );
};

export default ProgressBar;
