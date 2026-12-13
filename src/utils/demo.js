// One-click demo account for presentations. It lives next to (not instead of) the user's own
// account, so trying the demo never overwrites a real signup.
import { makePassId } from './ticketCode'
import { to12h } from './organizer'

export const DEMO_ACCOUNT = { name: 'Demo User', email: 'demo@eventverse.in', password: 'demo1234' }
export const DEMO_EVENT_ID = 'my-demo-1'

const isoDay = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
const display = (iso) => new Date(`${iso}T12:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })

/**
 * Sample data for the demo account:
 *  - an organizer event (5 days from now) with three guests, one already checked in,
 *  - two passes for the demo user on the next upcoming events,
 *  - a small wishlist.
 * Pass IDs are fixed, real-format IDs (valid check character), so they can be typed in a viva.
 */
export function buildDemoData(upcomingEvents, now = new Date()) {
  const day = new Date(now)
  day.setDate(day.getDate() + 5)
  const date = isoDay(day)

  const hosted = {
    id: DEMO_EVENT_ID,
    title: 'EventVerse Demo Night',
    category: 'Music',
    zone: 'Chandigarh',
    city: 'Chandigarh',
    date,
    displayDate: display(date),
    time: to12h('19:00'),
    venue: 'Rock Garden Amphitheatre',
    price: 299,
    rating: null,
    organizer: DEMO_ACCOUNT.name,
    ownerEmail: DEMO_ACCOUNT.email,
    image: 'https://images.unsplash.com/photo-1501386761578-eac5c94b800a?auto=format&fit=crop&w=1000&q=80',
    description: 'A live acoustic evening with local bands, food stalls and fairy lights at the Rock Garden.',
  }

  const pass = (body, event, seats, guest, email, phone) => ({
    id: makePassId(body),
    eventId: event.id,
    eventTitle: event.title,
    date: event.displayDate,
    time: event.time,
    venue: event.venue,
    seats,
    attendee: guest,
    email,
    phone,
    city: 'Chandigarh',
    total: seats.length * (Number(event.price) || 0),
    ownerEmail: email,
    bookedAt: now.toISOString(),
  })

  const [first, second, third] = upcomingEvents
  const bookings = [
    pass('DM0B9QX2', hosted, [4, 5], 'Riya Sharma', 'riya@example.com', '9876500001'),
    pass('DM0C4RTV', hosted, [12], 'Kabir Singh', 'kabir@example.com', '9876500002'),
    pass('DM0D8HJW', hosted, [30, 31, 32], 'Ananya Gupta', 'ananya@example.com', '9876500003'),
  ]
  if (first) bookings.push(pass('DM0E2NPZ', first, [21, 22], DEMO_ACCOUNT.name, DEMO_ACCOUNT.email, '9876500000'))
  if (second) bookings.push(pass('DM0F6GKS', second, [10], DEMO_ACCOUNT.name, DEMO_ACCOUNT.email, '9876500000'))

  const checkedIn = new Date(now)
  checkedIn.setMinutes(checkedIn.getMinutes() - 20)

  return {
    myEvents: [hosted],
    bookings,
    checkIns: { [bookings[0].id]: checkedIn.toISOString() },
    wishlist: [third?.id, DEMO_EVENT_ID].filter((id) => id != null),
  }
}
