import { useEffect, useRef, useState } from 'react';

/**
 * Строка поиска. Проп onSearch(query) — обработчик из варианта 7.
 * Поиск запускается с задержкой после ввода (setTimeout), по Enter — сразу, Escape очищает поле.
 */
export default function SearchBar({ value = '', onSearch, placeholder = 'Поиск…', delay = 400, label = 'Поиск' }) {
  const [text, setText] = useState(value);
  const timer = useRef(null);

  useEffect(() => setText(value), [value]);
  useEffect(() => () => clearTimeout(timer.current), []);

  const handleChange = (e) => {
    const next = e.target.value;
    setText(next);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => onSearch(next.trim()), delay);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Escape') {
      clearTimeout(timer.current);
      setText('');
      onSearch('');
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    clearTimeout(timer.current);
    onSearch(text.trim());
  };

  return (
    <form className="search" role="search" onSubmit={handleSubmit}>
      <label className="visually-hidden" htmlFor="search-input">
        {label}
      </label>
      <input
        id="search-input"
        className="input search__input"
        type="search"
        value={text}
        placeholder={placeholder}
        maxLength={100}
        onChange={handleChange}
        onKeyDown={handleKeyDown}
      />
      <button type="submit" className="btn search__btn">
        Найти
      </button>
    </form>
  );
}
