import useCountdown from '../hooks/useCountdown'
import { getEventEnd, getEventStart } from '../utils/eventDates'

const pad = (n) => String(n).padStart(2, '0')

export default function Countdown({ event }) {
  const start = getEventStart(event)
  const left = useCountdown(start)
  const ended = (getEventEnd(event)?.getTime() ?? 0) < left.now.getTime()

  if (!start) return null
  if (left.done) {
    return (
      <div className="ev-countdown ev-countdown-done" role="status">
        {ended ? 'This event has ended.' : '🔴 Happening now — enjoy!'}
      </div>
    )
  }
  const units = [['Days', left.days], ['Hours', left.hours], ['Min', left.minutes], ['Sec', left.seconds]]
  return (
    <div className="ev-countdown" role="timer" aria-label={`Starts in ${left.days} days ${left.hours} hours ${left.minutes} minutes`}>
      <span className="ev-countdown-title">Starts in</span>
      <div className="ev-countdown-units">
        {units.map(([label, value]) => (
          <div key={label}><strong>{pad(value)}</strong><span>{label}</span></div>
        ))}
      </div>
    </div>
  )
}
