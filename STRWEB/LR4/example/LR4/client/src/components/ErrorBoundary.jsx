import { Component } from 'react';

// Классовый компонент: перехват ошибок рендера дочерних компонентов (есть только у классов).
// Проп onError — обработчик из задания варианта 7.
export default class ErrorBoundary extends Component {
  static defaultProps = {
    onError: null,
    fallbackTitle: 'Что-то пошло не так',
  };

  state = { error: null };

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error('ErrorBoundary:', error, info?.componentStack);
    this.props.onError?.(error, info);
  }

  handleReset = () => {
    this.setState({ error: null });
  };

  render() {
    if (this.state.error) {
      return (
        <div className="alert alert--error error-boundary" role="alert">
          <strong>{this.props.fallbackTitle}</strong>
          <span>{this.state.error.message}</span>
          <button type="button" className="btn btn--small" onClick={this.handleReset}>
            Попробовать снова
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
