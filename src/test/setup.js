import { afterEach, beforeEach, vi } from 'vitest'
import { clearWeatherCache } from '../utils/weather'

// Pages are lazy-loaded in the app; tests use the same pages imported eagerly so renders stay synchronous.
vi.mock('../pages/lazyPages', async () => {
  const [About, Auth, Calendar, Dashboard, Discover, EventDetails, Home, MapPage, NotFound, Register, TicketPage, CheckIn, Organizer] =
    await Promise.all(['About', 'Auth', 'Calendar', 'Dashboard', 'Discover', 'EventDetails', 'Home', 'Map', 'NotFound', 'Register', 'TicketPage', 'CheckIn', 'Organizer']
      .map((name) => import(`../pages/${name}.jsx`).then((m) => m.default)))
  return { About, Auth, Calendar, Dashboard, Discover, EventDetails, Home, MapPage, NotFound, Register, TicketPage, CheckIn, Organizer }
})

beforeEach(() => {
  // The sample events have fixed dates, so every test runs on the same "today".
  // Without this, tests start failing as soon as the earliest sample event is in the past.
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-12-05T10:00:00'))
  localStorage.clear()
  document.body.className = ''
  clearWeatherCache()
  window.scrollTo = vi.fn()
  window.print = vi.fn()
})

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})
