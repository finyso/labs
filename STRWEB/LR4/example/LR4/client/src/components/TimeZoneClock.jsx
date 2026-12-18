import { Component } from 'react';
import { USER_TZ, utcOffsetLabel } from '../utils/format.js';

const fmt = (timeZone, withSeconds) =>
  new Intl.DateTimeFormat('ru-RU', {
    timeZone,
    weekday: 'short',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: withSeconds ? '2-digit' : undefined,
  });

// Классовый компонент с жизненным циклом: часы запускаются в componentDidMount,
// тикают через цепочку setTimeout (выровненную по началу секунды) и останавливаются в componentWillUnmount.
export default class TimeZoneClock extends Component {
  static defaultProps = {
    showSeconds: true,
    showUtc: true,
    variant: 'bar',
  };

  state = { now: new Date() };

  timerId = null;

  componentDidMount() {
    this.schedule();
  }

  componentDidUpdate(prevProps) {
    if (prevProps.showSeconds !== this.props.showSeconds) {
      clearTimeout(this.timerId);
      this.schedule();
    }
  }

  componentWillUnmount() {
    clearTimeout(this.timerId);
  }

  schedule() {
    const step = this.props.showSeconds ? 1000 : 60_000;
    const delay = step - (Date.now() % step);
    this.timerId = setTimeout(() => {
      this.setState({ now: new Date() });
      this.schedule();
    }, delay);
  }

  render() {
    const { now } = this.state;
    const { showSeconds, showUtc, variant } = this.props;
    return (
      <div className={`tz-clock tz-clock--${variant}`}>
        <span className="tz-clock__zone" title="Часовой пояс браузера">
          {USER_TZ} ({utcOffsetLabel(now)})
        </span>
        <time className="tz-clock__local" dateTime={now.toISOString()}>
          {fmt(USER_TZ, showSeconds).format(now)}
        </time>
        {showUtc && <span className="tz-clock__utc">UTC: {fmt('UTC', showSeconds).format(now)}</span>}
      </div>
    );
  }
}
