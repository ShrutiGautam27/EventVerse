import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import QRCode from '../components/QRCode'
import { store } from '../store/store'
import { addBooking } from '../store/eventVerseSlice'
import { generatePassId, isValidPassId, makePassId, normalizePassId, parseTicketCode, signPass, ticketPayload, verifyTicket } from '../utils/ticketCode'
import { EMPTY_FORM, buildAnalytics, formToEvent, to12h, to24h, validateEvent } from '../utils/organizer'
import { loginAs, mockWeather, renderApp } from './helpers'
import { decodeQrSvg } from './qrDecode'

const inDays = (n) => {
  const d = new Date()
  d.setDate(d.getDate() + n)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
const booking = (over = {}) => ({ id: 'EV-5550001', eventId: 1, eventTitle: 'Neon Nights Festival', date: 'd', time: 't', venue: 'v', seats: [1, 2], attendee: 'Riya', total: 998, ...over })

describe('ticket codes (unit)', () => {
  it('makes random, unique pass IDs with a valid check character', () => {
    const ids = Array.from({ length: 300 }, () => generatePassId())
    ids.forEach((id) => {
      expect(id).toMatch(/^EV-[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]$/)
      expect(isValidPassId(id)).toBe(true)
    })
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('never reuses an ID that is already taken', () => {
    // A "random" source that keeps repeating the same draws: A, A, B, A, A, B…
    const toBytes = (body) => [...body].map((ch) => '0123456789ABCDEFGHJKMNPQRSTVWXYZ'.indexOf(ch))
    const draws = [toBytes('DM0B9QX2'), toBytes('DM0B9QX2'), toBytes('DM0C4RTV')]
    let n = 0
    const fake = (bytes) => bytes.set(draws[n++ % draws.length])
    const first = generatePassId([], fake)
    expect(first).toBe('EV-DM0B-9QX2-T')
    n = 0
    expect(generatePassId([first], fake)).toBe('EV-DM0C-4RTV-9') // skipped the taken one
    expect(() => generatePassId([first, 'EV-DM0C-4RTV-9'], fake)).toThrow(/unique pass ID/)
  })

  it('rejects mistyped and made-up IDs with the check character', () => {
    const id = makePassId('DM0B9QX2')
    expect(id).toBe('EV-DM0B-9QX2-T')
    expect(isValidPassId(id)).toBe(true)
    expect(isValidPassId('EV-DM0B-9QX3-T')).toBe(false) // one character wrong
    expect(isValidPassId('EV-DM0B-Q9X2-T')).toBe(false) // two characters swapped
    expect(isValidPassId('EV-1234567')).toBe(true) // passes from older versions still work
    expect(isValidPassId('hello')).toBe(false)
  })

  it('reads typed IDs however they are written', () => {
    expect(normalizePassId(' ev dm0b 9qx2 t ')).toBe('EV-DM0B-9QX2-T')
    expect(normalizePassId('EVDMOB9QX2T')).toBe('EV-DM0B-9QX2-T') // letter O read as zero
    expect(parseTicketCode('ev-1234567')).toEqual({ id: 'EV-1234567' })
    expect(parseTicketCode(' eventverse:ev-1234567 ')).toEqual({ id: 'EV-1234567' })
    expect(parseTicketCode('')).toEqual({ id: '' })
  })

  it('verifies the QR against the booking and catches edited QR codes', () => {
    const pass = booking({ id: makePassId('DM0C4RTV'), eventId: 1, seats: [2, 1] })
    const qr = ticketPayload(pass)
    expect(qr).toBe(`EVENTVERSE:1|EV-DM0C-4RTV-9|1|1.2|${signPass(pass)}`)
    const list = [pass]
    expect(verifyTicket('', list, {}).status).toBe('empty')
    expect(verifyTicket('EV-DM0C-4RTV-8', list, {}).status).toBe('invalid')
    expect(verifyTicket(makePassId('ZZZZZZZZ'), list, {}).status).toBe('not-found')
    expect(verifyTicket(qr, list, {}).status).toBe('valid')
    expect(verifyTicket(qr.replace('|1.2|', '|1.2.3|'), list, {}).status).toBe('tampered')
    expect(verifyTicket(qr.replace('|1|1.2', '|2|1.2'), list, {}).status).toBe('tampered')
    expect(verifyTicket('ev dm0c 4rtv 9', list, {}).status).toBe('valid')
    expect(verifyTicket(qr, list, {}, '5').status).toBe('wrong-event')
    expect(verifyTicket(qr, list, {}, '1').status).toBe('valid')
    expect(verifyTicket(qr, list, { [pass.id]: '2026-12-12T13:00:00Z' })).toMatchObject({ status: 'already', at: '2026-12-12T13:00:00Z' })
    // legacy passes (no signature) still check in
    expect(verifyTicket('EVENTVERSE:EV-5550001', [booking()], {}).status).toBe('valid')
  })
})

describe('QR code component', () => {
  it('draws a QR that decodes back to its value', () => {
    render(<QRCode value="EVENTVERSE:EV-1234567" label="Pass QR" />)
    const svg = screen.getByRole('img', { name: 'Pass QR' })
    expect(decodeQrSvg(svg)).toBe('EVENTVERSE:EV-1234567')
  })
})

describe('organizer helpers (unit)', () => {
  it('converts times both ways', () => {
    expect(to12h('18:30')).toBe('6:30 PM')
    expect(to12h('00:05')).toBe('12:05 AM')
    expect(to12h('12:00')).toBe('12:00 PM')
    expect(to24h('6:30 PM')).toBe('18:30')
    expect(to24h('12:15 AM')).toBe('00:15')
    expect(to24h('nonsense')).toBe('18:00')
  })

  it('validates every field', () => {
    const now = new Date('2026-12-09T10:00:00')
    const errors = validateEvent({ ...EMPTY_FORM, title: 'Hi', date: '2026-12-01', venue: '', price: '-5', image: 'http://x', description: 'short' }, now)
    expect(Object.keys(errors).sort()).toEqual(['date', 'description', 'image', 'price', 'title', 'venue'])
    const ok = validateEvent({ ...EMPTY_FORM, title: 'Jazz Night', date: '2026-12-20', venue: 'Rock Garden', price: '0', description: 'Live jazz by the lake.' }, now)
    expect(ok).toEqual({})
  })

  it('builds an event the rest of the app can show', () => {
    const event = formToEvent({ ...EMPTY_FORM, title: ' Jazz Night ', date: '2026-12-20', time: '19:00', venue: 'Rock Garden', price: '250', description: 'Live jazz by the lake.' }, { id: 'my-1', user: { name: 'Asha', email: 'a@x.test' } })
    expect(event).toMatchObject({ id: 'my-1', title: 'Jazz Night', time: '7:00 PM', price: 250, organizer: 'Asha', ownerEmail: 'a@x.test', rating: null })
    expect(event.displayDate).toBe('20 December 2026')
    expect(event.image).toMatch(/^https:\/\//)
  })

  it('sums bookings, seats and revenue per event and finds the top category', () => {
    const events = [{ id: 'my-1', title: 'A', category: 'Music' }, { id: 'my-2', title: 'B', category: 'Comedy' }]
    const stats = buildAnalytics(events, [
      booking({ id: 'x1', eventId: 'my-1', seats: [1], total: 100 }),
      booking({ id: 'x2', eventId: 'my-1', seats: [2, 3], total: 200 }),
      booking({ id: 'x3', eventId: 'my-2', seats: [4], total: 0 }),
      booking({ id: 'x4', eventId: 99, seats: [5], total: 999 }),
    ])
    expect(stats.totals).toEqual({ bookings: 3, seats: 4, revenue: 300 })
    expect(stats.rows[0]).toMatchObject({ id: 'my-1', bookings: 2, seats: 3, revenue: 300 })
    expect(stats.topCategory).toEqual({ name: 'Music', seats: 3 })
  })
})

describe('check-in page', () => {
  it('lets a valid pass in once, warns on a second scan and rejects unknown passes', async () => {
    loginAs()
    store.dispatch(addBooking(booking({ id: 'EV-7000001', attendee: 'Kabir' })))
    const user = userEvent.setup()
    renderApp('/checkin')
    expect(screen.getByText('0/1 checked in')).toBeTruthy()

    const input = screen.getByLabelText('Pass ID')
    await user.type(input, 'ev-7000001')
    await user.click(screen.getByRole('button', { name: 'Check in' }))
    expect(screen.getByText(/Valid pass/)).toBeTruthy()
    expect(screen.getByText('1/1 checked in')).toBeTruthy()
    expect(JSON.parse(localStorage.getItem('eventverseCheckIns'))).toHaveProperty('EV-7000001')
    expect(document.activeElement).toBe(input) // ready for the next guest

    await user.type(input, 'EVENTVERSE:EV-7000001')
    await user.click(screen.getByRole('button', { name: 'Check in' }))
    expect(screen.getByText(/Already checked in/)).toBeTruthy()

    await user.type(input, 'EV-0000000')
    await user.click(screen.getByRole('button', { name: 'Check in' }))
    expect(screen.getByText(/Pass not found/)).toBeTruthy()
  })

  it('shows the checked-in status on the ticket', () => {
    loginAs()
    renderApp('/ticket/EV-7000001')
    expect(screen.getByText('✔ Checked in')).toBeTruthy()
  })

  it('explains when the browser has no camera API', () => {
    loginAs()
    renderApp('/checkin')
    expect(screen.getByText(/can't open a camera/)).toBeTruthy()
  })

  it('offers the camera even without BarcodeDetector (desktop Chrome uses jsQR)', () => {
    expect('BarcodeDetector' in window).toBe(false)
    Object.defineProperty(navigator, 'mediaDevices', { value: { getUserMedia: vi.fn() }, configurable: true })
    try {
      loginAs()
      renderApp('/checkin')
      expect(screen.getByRole('button', { name: /Start camera/ })).toBeTruthy()
      expect(screen.queryByText(/can't open a camera/)).toBeNull()
    } finally {
      delete navigator.mediaDevices
    }
  })

  it('is only for logged-in users', () => {
    renderApp('/checkin')
    expect(screen.getByText(/Demo mode/)).toBeTruthy()
  })
})

describe('organizer mode', () => {
  it('creates, shows everywhere, edits, analyses and deletes an event', async () => {
    loginAs('Asha Verma')
    mockWeather()
    const user = userEvent.setup()
    const page = renderApp('/organizer')

    // Validation first
    await user.click(screen.getByRole('button', { name: 'Publish event' }))
    expect(screen.getByText('Title must be at least 3 characters.')).toBeTruthy()
    expect(screen.getByLabelText('Event title').getAttribute('aria-invalid')).toBe('true')

    await user.type(screen.getByLabelText('Event title'), 'Lakeside Jazz Night')
    await user.selectOptions(screen.getByLabelText('Category'), 'Music')
    await user.selectOptions(screen.getByLabelText('Location'), 'Panchkula')
    await user.type(screen.getByLabelText('Date'), inDays(5))
    await user.type(screen.getByLabelText('Venue'), 'Cactus Garden')
    await user.clear(screen.getByLabelText('Price (₹)'))
    await user.type(screen.getByLabelText('Price (₹)'), '350')
    await user.type(screen.getByLabelText('Description'), 'Smooth live jazz by the water.')
    await user.click(screen.getByRole('button', { name: 'Publish event' }))

    const list = document.getElementById('myEventsList')
    expect(within(list).getByText('Lakeside Jazz Night')).toBeTruthy()
    const saved = JSON.parse(localStorage.getItem('eventverseMyEvents'))
    expect(saved).toHaveLength(1)
    expect(saved[0]).toMatchObject({ title: 'Lakeside Jazz Night', zone: 'Panchkula', price: 350, organizer: 'Asha Verma', time: '6:00 PM' })
    const id = saved[0].id

    // Shows up on Discover and can be opened and booked like any other event
    page.unmount()
    const discover = renderApp('/events?zone=Panchkula')
    expect([...document.querySelectorAll('#allEvents .event-card h3')].map((h) => h.textContent)).toContain('Lakeside Jazz Night')
    discover.unmount()
    const details = renderApp(`/events/${id}`)
    expect(screen.getByRole('heading', { name: 'Lakeside Jazz Night' })).toBeTruthy()
    details.unmount()

    // A booking for it shows in analytics
    store.dispatch(addBooking(booking({ id: 'EV-7100001', eventId: id, eventTitle: 'Lakeside Jazz Night', seats: [5, 6], total: 700 })))
    renderApp('/organizer')
    await user.click(screen.getByRole('tab', { name: 'Analytics' }))
    expect(document.getElementById('orgSeatCount').textContent).toBe('2')
    expect(document.getElementById('orgRevenue').textContent).toBe('₹700')
    expect(document.getElementById('orgTopCategory').textContent).toContain('Music (2 seats)')

    // Edit
    await user.click(screen.getByRole('tab', { name: /My events/ }))
    await user.click(screen.getByRole('button', { name: 'Edit Lakeside Jazz Night' }))
    expect(screen.getByLabelText('Event title').value).toBe('Lakeside Jazz Night')
    expect(screen.getByLabelText('Start time').value).toBe('18:00')
    await user.clear(screen.getByLabelText('Event title'))
    await user.type(screen.getByLabelText('Event title'), 'Lakeside Jazz & Blues')
    await user.click(screen.getByRole('button', { name: 'Save changes' }))
    expect(JSON.parse(localStorage.getItem('eventverseMyEvents'))[0].title).toBe('Lakeside Jazz & Blues')

    // Delete (with confirmation)
    await user.click(screen.getByRole('button', { name: 'Delete Lakeside Jazz & Blues' }))
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Keep event' }))
    expect(JSON.parse(localStorage.getItem('eventverseMyEvents'))).toHaveLength(1)
    await user.click(screen.getByRole('button', { name: 'Delete Lakeside Jazz & Blues' }))
    await user.click(screen.getByRole('button', { name: 'Yes, delete' }))
    expect(JSON.parse(localStorage.getItem('eventverseMyEvents'))).toHaveLength(0)
    expect(screen.getByText(/No events yet/)).toBeTruthy()
  })

  it('only lists events created by the logged-in organizer', () => {
    localStorage.setItem('eventverseUser', JSON.stringify({ name: 'Someone Else', email: 'other@example.com' }))
    store.dispatch({ type: 'eventVerse/createEvent', payload: formToEvent({ ...EMPTY_FORM, title: 'Not yours', date: inDays(3), venue: 'Somewhere', description: 'Someone else made this.' }, { id: 'my-x', user: { name: 'Test User', email: 'test@example.com' } }) })
    renderApp('/organizer')
    expect(within(document.getElementById('myEventsList')).queryByText('Not yours')).toBeNull()
  })
})

describe('wishlist with string ids', () => {
  it('keeps saved live/organizer events after a reload', async () => {
    localStorage.setItem('eventverseWishlist', JSON.stringify([1, 'my-123', 'tm-abc']))
    vi.resetModules()
    const { store: fresh } = await import('../store/store')
    expect(fresh.getState().eventVerse.wishlist).toEqual([1, 'my-123', 'tm-abc'])
  })
})

describe('accessibility helpers', () => {
  it('has a skip link that moves focus to the main content', async () => {
    mockWeather()
    const user = userEvent.setup()
    renderApp('/events')
    await user.click(screen.getByText('Skip to content'))
    expect(document.activeElement).toBe(document.getElementById('main-content'))
  })

  it('gives focus back to the search button after the quick search closes', async () => {
    mockWeather()
    const user = userEvent.setup()
    renderApp('/events')
    const opener = screen.getByRole('button', { name: 'Quick search' })
    await user.click(opener)
    expect(document.activeElement).toBe(screen.getByLabelText('Search events and pages'))
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog', { name: 'Quick search' })).toBeNull()
    expect(document.activeElement).toBe(opener)
  })
})
