// Pure helper so the countdown maths can be tested without timers.
export function getTimeLeft(target, now = new Date()) {
  if (!target) return { done: true, days: 0, hours: 0, minutes: 0, seconds: 0 }
  const diff = target.getTime() - now.getTime()
  if (diff <= 0) return { done: true, days: 0, hours: 0, minutes: 0, seconds: 0 }
  const s = Math.floor(diff / 1000)
  return { done: false, days: Math.floor(s / 86400), hours: Math.floor((s % 86400) / 3600), minutes: Math.floor((s % 3600) / 60), seconds: s % 60 }
}
