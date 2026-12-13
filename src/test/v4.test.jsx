import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { events as demoEvents } from '../data/events'
import { store } from '../store/store'
import { addBooking } from '../store/eventVerseSlice'
import { DEMO_ACCOUNT, DEMO_EVENT_ID, buildDemoData } from '../utils/demo'
import { getUpcomingEvents } from '../utils/eventDates'
import { buildGuestList, guestsToCsv } from '../utils/organizer'
import { isValidPassId } from '../utils/ticketCode'
import { loginAs, mockWeather, renderApp } from './helpers'

const pass = (over = {}) => ({
  id: 'EV-1110001', eventId: 1, eventTitle: 'Neon Nights Festival', date: 'd', time: 't', venue: 'v',
  seats: [1], attendee: 'Guest', email: 'g@example.com', phone: '9000000000', total: 499, ...over,
})

describe('demo data (unit)', () => {
  it('builds a hosted event, guests and passes with real pass IDs', () => {
    const data = buildDemoData(getUpcomingEvents(demoEvents), new Date())
    expect(data.myEvents[0]).toMatchObject({ id: DEMO_EVENT_ID, ownerEmail: DEMO_ACCOUNT.email })
    expect(data.bookings.length).toBeGreaterThanOrEqual(3)
    data.bookings.forEach((b) => expect(isValidPassId(b.id)).toBe(true))
    expect(new Set(data.bookings.map((b) => b.id)).size).toBe(data.bookings.length)
    expect(Object.keys(data.checkIns)).toEqual([data.bookings[0].id])
  })
})

describe('guest list (unit)', () => {
  it('lists passes for my events only, with check-in status', () => {
    const rows = buildGuestList(
      [{ id: 'my-1', title: 'Jazz' }],
      [pass({ id: 'A', eventId: 'my-1', attendee: 'Zoya', seats: [3, 1] }), pass({ id: 'B', eventId: 'my-1', attendee: 'Aman' }), pass({ id: 'C', eventId: 99 })],
      { A: '2026-12-12T13:00:00.000Z' },
    )
    expect(rows.map((r) => r.guest)).toEqual(['Aman', 'Zoya'])
    expect(rows[1]).toMatchObject({ seats: [1, 3], checkedInAt: '2026-12-12T13:00:00.000Z' })
  })

  it('writes CSV that spreadsheets open safely', () => {
    const csv = guestsToCsv([{ id: 'EV-1', event: 'Jazz "Night"', guest: '=HYPERLINK("x")', email: '', phone: '', seats: [1, 2], total: 100, checkedInAt: null }])
    const [header, row] = csv.split('\r\n')
    expect(header).toBe('"Pass ID","Event","Guest","Email","Phone","Seats","Amount (INR)","Checked in at"')
    expect(row).toContain('"Jazz ""Night"""') // quotes escaped
    expect(row).toContain(`"'=HYPERLINK(""x"")"`) // formula disarmed
    expect(row).toContain('"1 2"')
  })
})

describe('demo account', () => {
  it('logs in with one click and comes with passes, a hosted event and guests', async () => {
    mockWeather()
    localStorage.setItem('eventverseAccount', JSON.stringify({ name: 'Shruti', email: 'shruti@example.com', password: 'secret1' }))
    const user = userEvent.setup()
    renderApp('/login')
    expect(screen.getByText(DEMO_ACCOUNT.email)).toBeTruthy()
    await user.click(screen.getByRole('button', { name: /Try the demo/ }))

    expect(await screen.findByText(/Welcome back, Demo User/)).toBeTruthy()
    expect(document.getElementById('passCount').textContent).toBe('2') // only the demo user's own passes
    // The user's real account is untouched
    expect(JSON.parse(localStorage.getItem('eventverseAccount')).email).toBe('shruti@example.com')

    await user.click(screen.getByRole('button', { name: /Organizer/ }))
    await user.click(screen.getByRole('tab', { name: /Guest list \(3\)/ }))
    const table = screen.getByRole('table')
    expect(within(table).getByText('Riya Sharma')).toBeTruthy()
    expect(within(table).getByText('EV-DM0D-8HJW-0')).toBeTruthy()
    expect(document.getElementById('orgGuestSummary').textContent).toBe('1 of 3 passes checked in')
  })

  it('checks guests in only for the chosen event', async () => {
    localStorage.setItem('eventverseUser', JSON.stringify({ name: DEMO_ACCOUNT.name, email: DEMO_ACCOUNT.email }))
    const user = userEvent.setup()
    renderApp('/checkin')
    await user.selectOptions(screen.getByLabelText(/Checking in for/), DEMO_EVENT_ID)
    expect(screen.getByText('1/3 checked in')).toBeTruthy()

    const input = screen.getByLabelText('Pass ID')
    await user.type(input, 'ev dm0d 8hjw 0{Enter}') // typed loosely: spaces, lower case
    expect(screen.getByText(/Valid pass/)).toBeTruthy()
    expect(screen.getByText('2/3 checked in')).toBeTruthy()

    await user.type(input, 'EV-DM0E-2NPZ-F{Enter}') // the demo user's pass for another event
    expect(screen.getByText(/Pass is for a different event/)).toBeTruthy()

    await user.type(input, 'EV-DM0D-8HJW-1{Enter}') // one character wrong
    expect(screen.getByText(/Not a valid pass ID/)).toBeTruthy()
  })

  it('also works by typing the demo email and password', async () => {
    localStorage.removeItem('eventverseUser')
    const user = userEvent.setup()
    renderApp('/login')
    await user.type(screen.getByLabelText('Email'), DEMO_ACCOUNT.email)
    await user.type(screen.getByLabelText('Password'), DEMO_ACCOUNT.password)
    await user.click(within(document.getElementById('loginForm')).getByRole('button', { name: /^Login/ }))
    expect(await screen.findByText(/Welcome back, Demo User/)).toBeTruthy()
    // Seeding twice does not duplicate anything
    expect(store.getState().eventVerse.myEvents.filter((e) => e.id === DEMO_EVENT_ID)).toHaveLength(1)
  })
})

describe('seats and passes belong to people', () => {
  it('marks seats on existing passes as sold', () => {
    mockWeather()
    store.dispatch(addBooking(pass({ id: 'EV-1110002', eventId: 2, seats: [10, 11], ownerEmail: 'someone@example.com' })))
    renderApp('/events/2')
    expect(screen.getByRole('button', { name: '10' }).disabled).toBe(true)
    expect(screen.getByRole('button', { name: '12' }).disabled).toBe(false)
    expect(screen.getByText(/Taken \(\d+ sold\)/)).toBeTruthy()
  })

  it('shows each user only their own passes', () => {
    mockWeather()
    loginAs('Test User') // test@example.com
    store.dispatch(addBooking(pass({ id: 'EV-1110003', ownerEmail: 'test@example.com', eventTitle: 'Mine' })))
    store.dispatch(addBooking(pass({ id: 'EV-1110004', ownerEmail: 'other@example.com', eventTitle: 'Not mine' })))
    renderApp('/dashboard')
    expect(screen.getByText('Mine')).toBeTruthy()
    expect(screen.queryByText('Not mine')).toBeNull()
  })
})
