import { useEffect, useState } from 'react'
import { getTimeLeft } from '../utils/countdown'

/** Live time left until `target` (a Date). Ticks once a second and cleans up on unmount. */
export default function useCountdown(target) {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(id)
  }, [])
  return { ...getTimeLeft(target, now), now }
}
