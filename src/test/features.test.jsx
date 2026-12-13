import { act, fireEvent, render, renderHook, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { events } from '../data/events'
import ErrorBoundary from '../components/ErrorBoundary'
import useCountdown from '../hooks/useCountdown'
import { getTimeLeft } from '../utils/countdown'
import { buildIcs } from '../utils/ics'
import { searchPalette } from '../utils/palette'
import { getRecent, pushRecent } from '../utils/recent'
import { addBooking, cancelBooking, toggleWishlistItem } from '../store/eventVerseSlice'
import { store } from '../store/store'
import { loginAs, mockWeather, renderApp, setToday } from './helpers'

const TODAY = '2026-12-10T10:00:00'

beforeEach(() => {
  setToday(TODAY)
  mockWeather()
})

// The Redux store is a singleton shared by every test in this file: reset what tests touch.
afterEach(() => {
  store.getState().eventVerse.bookings.forEach((b) => store.dispatch(cancelBooking(b.id)))
  store.getState().eventVerse.wishlist.forEach((id) => store.dispatch(toggleWishlistItem(id)))
})

describe('ErrorBoundary', () => {
  const Bomb = ({ explode }) => {
    if (explode) throw new Error('boom')
    return <p>all good</p>
  }

  it('shows a friendly fallback instead of a blank page, and recovers via Try again', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    let explode = true
    const Flaky = () => <Bomb explode={explode} />
    render(<ErrorBoundary><Flaky /></ErrorBoundary>)
    expect(screen.getByRole('alert').textContent).toMatch(/Something went wrong/)
    explode = false
    await userEvent.setup().click(screen.getByRole('button', { name: 'Try again' }))
    expect(screen.getByText('all good')).toBeTruthy()
  })

  it('clears the error when the route key changes', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const { rerender } = render(<ErrorBoundary resetKey="/a"><Bomb explode /></ErrorBoundary>)
    expect(screen.getByRole('alert')).toBeTruthy()
    rerender(<ErrorBoundary resetKey="/b"><Bomb explode={false} /></ErrorBoundary>)
    expect(screen.getByText('all good')).toBeTruthy()
  })
})

describe('countdown', () => {
  it('splits the time left into days, hours, minutes and seconds', () => {
    const now = new Date('2026-12-10T00:00:00Z')
    const target = new Date(now.getTime() + ((2 * 24 + 3) * 3600 + 4 * 60 + 5) * 1000)
    expect(getTimeLeft(target, now)).toEqual({ done: false, days: 2, hours: 3, minutes: 4, seconds: 5 })
  })

  it('is done for past or missing targets', () => {
    expect(getTimeLeft(new Date('2020-01-01'), new Date('2026-01-01')).done).toBe(true)
    expect(getTimeLeft(null).done).toBe(true)
  })

  it('useCountdown ticks every second and stops on unmount', () => {
    vi.useFakeTimers() // fakes everything (incl. setInterval) for this test
    vi.setSystemTime(new Date('2026-12-10T10:00:00Z'))
    const target = new Date('2026-12-10T10:00:10Z')
    const { result, unmount } = renderHook(() => useCountdown(target))
    expect(result.current.seconds).toBe(10)
    act(() => { vi.advanceTimersByTime(3000) })
    expect(result.current.seconds).toBe(7)
    unmount()
    expect(vi.getTimerCount()).toBe(0)
  })

  it('shows a live timer on the event page and an "ended" note for past events', () => {
    renderApp('/events/1')
    const timer = screen.getByRole('timer')
    expect(timer.textContent).toMatch(/Starts in/)
    expect(within(timer).getByText('Days')).toBeTruthy()
  })

  it('says the event has ended for a past date', () => {
    setToday('2027-03-01T10:00:00')
    renderApp('/events/1')
    expect(screen.getByText('This event has ended.')).toBeTruthy()
  })
})

describe('add to calendar (.ics) and share', () => {
  it('builds a valid iCalendar body in UTC with escaped text', () => {
    const ics = buildIcs({ id: 1, title: 'Rock, Roll; Repeat', date: '2026-12-12', time: '6:30 PM', venue: 'Arena', city: 'Chandigarh', description: 'Line1\nLine2' })
    expect(ics.startsWith('BEGIN:VCALENDAR')).toBe(true)
    expect(ics.trim().endsWith('END:VCALENDAR')).toBe(true)
    expect(ics).toContain('DTSTART:20261212T130000Z') // 18:30 IST
    expect(ics).toContain('DTEND:20261212T160000Z')
    expect(ics).toContain('SUMMARY:Rock\\, Roll\\; Repeat')
    expect(ics).toContain('DESCRIPTION:Line1\\nLine2')
    expect(ics).toContain('LOCATION:Arena\\, Chandigarh')
  })

  it('returns null when an event has no date', () => {
    expect(buildIcs({ id: 9, title: 'x' })).toBeNull()
  })

  it('downloads a .ics file from the event page', async () => {
    URL.createObjectURL = vi.fn(() => 'blob:test')
    URL.revokeObjectURL = vi.fn()
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    await userEvent.setup().click((renderApp('/events/1'), screen.getByRole('button', { name: /Add to calendar/ })))
    expect(URL.createObjectURL).toHaveBeenCalledTimes(1)
    expect(click).toHaveBeenCalled()
    expect(screen.getByText('Calendar file downloaded 📅')).toBeTruthy()
  })

  it('copies the event link when the Web Share API is unavailable', async () => {
    const user = userEvent.setup() // installs its own clipboard stub, so set ours afterwards
    const writeText = vi.fn().mockResolvedValue()
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
    Object.defineProperty(navigator, 'share', { value: undefined, configurable: true })
    renderApp('/events/1')
    await user.click(screen.getByRole('button', { name: /Share/ }))
    expect(writeText).toHaveBeenCalledTimes(1)
    expect(await screen.findByText('Event link copied to clipboard 🔗')).toBeTruthy()
  })
})

describe('quick search (Ctrl+K command palette)', () => {
  it('finds events and pages', () => {
    expect(searchPalette('neon', events)[0]).toMatchObject({ label: 'Neon Nights Festival', to: '/events/1' })
    expect(searchPalette('', events).every((r) => r.hint === 'Page')).toBe(true)
    expect(searchPalette('zzzz-nothing', events)).toEqual([])
  })

  it('opens with Ctrl+K, filters, navigates with Enter and closes', async () => {
    const user = userEvent.setup()
    renderApp('/events')
    expect(screen.queryByRole('dialog', { name: 'Quick search' })).toBeNull()
    await user.keyboard('{Control>}k{/Control}')
    const input = screen.getByRole('combobox', { name: 'Search events and pages' })
    expect(document.activeElement).toBe(input)
    await user.type(input, 'neon')
    expect(within(screen.getByRole('listbox')).getAllByRole('option')[0].textContent).toMatch(/Neon Nights Festival/)
    await user.keyboard('{Enter}')
    expect(screen.queryByRole('dialog', { name: 'Quick search' })).toBeNull()
    expect(screen.getByText('Select your seats')).toBeTruthy()
  })

  it('opens from the navbar button, moves with arrow keys and closes with Escape', async () => {
    const user = userEvent.setup()
    renderApp('/events')
    await user.click(screen.getByRole('button', { name: 'Quick search' }))
    const options = () => within(screen.getByRole('listbox')).getAllByRole('option')
    expect(options()[0].getAttribute('aria-selected')).toBe('true')
    await user.keyboard('{ArrowDown}')
    expect(options()[1].getAttribute('aria-selected')).toBe('true')
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog', { name: 'Quick search' })).toBeNull()
  })

  it('shows an empty message when nothing matches and navigates to a page on click', async () => {
    const user = userEvent.setup()
    renderApp('/events')
    await user.click(screen.getByRole('button', { name: 'Quick search' }))
    await user.type(screen.getByRole('combobox', { name: 'Search events and pages' }), 'qqqqq')
    expect(screen.getByText(/No matches for/)).toBeTruthy()
    await user.clear(screen.getByRole('combobox', { name: 'Search events and pages' }))
    await user.click(within(screen.getByRole('listbox')).getByRole('option', { name: /About/ }))
    expect(screen.queryByRole('dialog', { name: 'Quick search' })).toBeNull()
    expect(screen.queryByText('DISCOVER')).toBeNull() // left the Discover page
  })
})

describe('dashboard: total spent, edit booking, recently viewed', () => {
  const seed = (extra = {}) => store.dispatch(addBooking({ id: 'EV-1111111', eventId: 2, eventTitle: 'Indie Beats Live', date: 'd', time: 't', venue: 'v', seats: [4, 5], attendee: 'Asha Verma', phone: '9876543210', total: 1200, ...extra }))

  it('adds up the total spent across bookings', () => {
    loginAs()
    seed()
    seed({ id: 'EV-2222222', total: 300 })
    renderApp('/dashboard')
    expect(document.getElementById('spentTotal').textContent).toBe('₹1500')
  })

  it('edits attendee name and phone, with validation, and saves to localStorage', async () => {
    loginAs()
    seed()
    const user = userEvent.setup()
    renderApp('/dashboard')
    await user.click(screen.getByRole('button', { name: 'Edit' }))
    const dialog = screen.getByRole('dialog', { name: 'Edit booking details' })
    const name = within(dialog).getByLabelText('Attendee name')
    const phone = within(dialog).getByLabelText('Phone number')
    expect(name.value).toBe('Asha Verma')

    await user.clear(name)
    await user.type(name, 'A')
    await user.clear(phone)
    await user.type(phone, '123')
    await user.click(within(dialog).getByRole('button', { name: 'Save changes' }))
    expect(within(dialog).getByText('Please enter your full name.')).toBeTruthy()
    expect(within(dialog).getByText('Phone number must be exactly 10 digits.')).toBeTruthy()

    await user.clear(name)
    await user.type(name, 'Riya Sharma')
    await user.clear(phone)
    await user.type(phone, '9123456780')
    await user.click(within(dialog).getByRole('button', { name: 'Save changes' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    const saved = JSON.parse(localStorage.getItem('eventverseBookings'))[0]
    expect(saved).toMatchObject({ id: 'EV-1111111', attendee: 'Riya Sharma', phone: '9123456780', seats: [4, 5] })
  })

  it('discard closes the edit dialog without changes', async () => {
    loginAs()
    seed()
    const user = userEvent.setup()
    renderApp('/dashboard')
    await user.click(screen.getByRole('button', { name: 'Edit' }))
    await user.type(screen.getByLabelText('Attendee name'), 'XYZ')
    await user.click(screen.getByRole('button', { name: 'Discard' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(store.getState().eventVerse.bookings[0].attendee).toBe('Asha Verma')
  })

  it('remembers opened events (newest first, no duplicates, max 6)', () => {
    ;[1, 2, 3, 2, 4, 5, 6, 7].forEach(pushRecent)
    expect(getRecent()).toEqual([7, 6, 5, 4, 2, 3])
  })

  it('ignores malformed recent data', () => {
    localStorage.setItem('eventverseRecent', '{"not":"a list"}')
    expect(getRecent()).toEqual([])
  })

  it('records an opened event and lists it under "Recently viewed" on the dashboard', () => {
    loginAs()
    const first = renderApp('/events/3')
    expect(getRecent()).toEqual([3])
    first.unmount()
    renderApp('/dashboard')
    const row = document.getElementById('recentEvents')
    expect(row).toBeTruthy()
    expect(within(row).getByText(events.find((e) => e.id === 3).title)).toBeTruthy()
  })

  it('hides the recently viewed section when nothing was opened', () => {
    loginAs()
    renderApp('/dashboard')
    expect(document.getElementById('recentEvents')).toBeNull()
  })
})

describe('discover: price filter', () => {
  it('filters Free only / up to ₹500 and clears with Clear filters', async () => {
    const user = userEvent.setup()
    renderApp('/events')
    const prices = () => [...document.querySelectorAll('#allEvents .event-price')].map((n) => n.textContent)
    await user.selectOptions(screen.getByLabelText('Price'), 'free')
    expect(prices().length).toBeGreaterThan(0)
    expect(prices().every((p) => p.startsWith('FREE'))).toBe(true)

    await user.selectOptions(screen.getByLabelText('Price'), '500')
    expect(prices().every((p) => p.startsWith('FREE') || Number(p.replace(/\D/g, '')) <= 500)).toBe(true)

    await user.selectOptions(screen.getByLabelText('Category'), 'Gaming')
    await user.selectOptions(screen.getByLabelText('Price'), 'free')
    if (!document.querySelector('#allEvents .event-card')) {
      await user.click(screen.getByRole('button', { name: 'Clear filters' }))
      expect(screen.getByLabelText('Price').value).toBe('all')
    }
  })
})

describe('back to top', () => {
  it('appears after scrolling and scrolls to the top when clicked', async () => {
    renderApp('/events')
    expect(screen.queryByRole('button', { name: 'Back to top' })).toBeNull()
    Object.defineProperty(window, 'scrollY', { value: 800, configurable: true })
    fireEvent.scroll(window)
    const btn = await screen.findByRole('button', { name: 'Back to top' })
    await userEvent.setup().click(btn)
    expect(window.scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'smooth' })
    Object.defineProperty(window, 'scrollY', { value: 0, configurable: true })
  })
})
