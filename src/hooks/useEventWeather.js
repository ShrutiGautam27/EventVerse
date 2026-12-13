import { useEffect, useState } from 'react'
import { getEventWeather } from '../utils/weather'

export function useEventWeather(event) {
  // The result remembers which event it belongs to, so a new event shows "loading" without an extra render.
  const [state, setState] = useState({ event: null, weather: { status: 'loading' } })
  useEffect(() => {
    let cancelled = false
    getEventWeather(event).then((result) => {
      if (!cancelled) setState({ event, weather: result })
    })
    return () => {
      cancelled = true
    }
  }, [event])
  return state.event === event ? state.weather : { status: 'loading' }
}
