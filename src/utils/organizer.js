import { displayName } from './format'
// Pure helpers for Organizer mode: form <-> event conversion, validation and analytics.
export const CATEGORIES = ['Music', 'Comedy', 'Sports', 'Food', 'Technology', 'College', 'Workshops', 'Gaming', 'Cultural', 'Education']
export const ZONES = ['Chandigarh', 'Mohali', 'Panchkula', 'Tricity']

export const EMPTY_FORM = {
  title: '', category: 'Music', zone: 'Chandigarh', date: '', time: '18:00', venue: '', price: '0', image: '', description: '',
}

const pad = (n) => String(n).padStart(2, '0')
export const todayIso = (now = new Date()) => `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`

/** "18:30" -> "6:30 PM" (the format the rest of the app uses) */
export function to12h(hhmm) {
  const [h, m] = String(hhmm).split(':').map(Number)
  if (Number.isNaN(h) || Number.isNaN(m)) return 'Time to be announced'
  const suffix = h >= 12 ? 'PM' : 'AM'
  return `${((h + 11) % 12) + 1}:${pad(m)} ${suffix}`
}

/** "6:30 PM" -> "18:30" (for editing an existing event) */
export function to24h(label) {
  const match = String(label).match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i)
  if (!match) return '18:00'
  let h = Number(match[1]) % 12
  if (match[3].toUpperCase() === 'PM') h += 12
  return `${pad(h)}:${match[2]}`
}

export function validateEvent(form, now = new Date()) {
  const errors = {}
  if (form.title.trim().length < 3) errors.title = 'Title must be at least 3 characters.'
  if (!form.date) errors.date = 'Pick a date.'
  else if (form.date < todayIso(now)) errors.date = 'The date cannot be in the past.'
  if (!/^\d{2}:\d{2}$/.test(form.time)) errors.time = 'Pick a start time.'
  if (form.venue.trim().length < 3) errors.venue = 'Enter the venue name.'
  const price = Number(form.price)
  if (form.price === '' || !Number.isInteger(price) || price < 0 || price > 100000) errors.price = 'Price must be a whole number from 0 to 100000 (0 = free).'
  if (form.image.trim() && !/^https:\/\/\S+$/i.test(form.image.trim())) errors.image = 'Image link must start with https://'
  if (form.description.trim().length < 10) errors.description = 'Describe the event in at least 10 characters.'
  return errors
}

const FALLBACK_IMAGE = 'https://images.unsplash.com/photo-1492684223066-81342ee5ff30?auto=format&fit=crop&w=1000&q=80'

/** Builds the event object the rest of the app understands. */
export function formToEvent(form, { id, user }) {
  return {
    id,
    title: form.title.trim(),
    category: form.category,
    zone: form.zone,
    city: form.zone,
    date: form.date,
    displayDate: new Date(`${form.date}T12:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' }),
    time: to12h(form.time),
    venue: form.venue.trim(),
    price: Number(form.price),
    rating: null,
    organizer: displayName(user),
    ownerEmail: user.email,
    image: form.image.trim() || FALLBACK_IMAGE,
    description: form.description.trim(),
  }
}

export const eventToForm = (event) => ({
  title: event.title,
  category: event.category,
  zone: event.zone,
  date: event.date,
  time: to24h(event.time),
  venue: event.venue,
  price: String(event.price),
  image: event.image === FALLBACK_IMAGE ? '' : event.image,
  description: event.description,
})

/** Per-event numbers for the analytics view, plus totals and the top category. */
export function buildAnalytics(events, bookings) {
  const rows = events.map((event) => {
    const forEvent = bookings.filter((b) => String(b.eventId) === String(event.id))
    const seats = forEvent.reduce((sum, b) => sum + b.seats.length, 0)
    const revenue = forEvent.reduce((sum, b) => sum + (Number(b.total) || 0), 0)
    return { id: event.id, title: event.title, category: event.category, bookings: forEvent.length, seats, revenue }
  })
  const byCategory = {}
  rows.forEach((row) => { byCategory[row.category] = (byCategory[row.category] || 0) + row.seats })
  const [topCategory] = Object.entries(byCategory).filter(([, seats]) => seats > 0).sort((a, b) => b[1] - a[1])
  return {
    rows: rows.sort((a, b) => b.seats - a.seats),
    totals: {
      bookings: rows.reduce((s, r) => s + r.bookings, 0),
      seats: rows.reduce((s, r) => s + r.seats, 0),
      revenue: rows.reduce((s, r) => s + r.revenue, 0),
    },
    topCategory: topCategory ? { name: topCategory[0], seats: topCategory[1] } : null,
    maxSeats: Math.max(1, ...rows.map((r) => r.seats)),
  }
}

/** One row per pass for the organizer's events, newest event first, with check-in status. */
export function buildGuestList(events, bookings, checkIns = {}) {
  const byId = new Map(events.map((e) => [String(e.id), e]))
  return bookings
    .filter((b) => byId.has(String(b.eventId)))
    .map((b) => ({
      id: b.id,
      eventId: String(b.eventId),
      event: byId.get(String(b.eventId)).title,
      guest: b.attendee,
      email: b.email || '',
      phone: b.phone || '',
      seats: [...b.seats].sort((x, y) => x - y),
      total: Number(b.total) || 0,
      checkedInAt: checkIns[b.id] || null,
    }))
    .sort((a, b) => a.event.localeCompare(b.event) || a.guest.localeCompare(b.guest))
}

/** CSV text for the guest list (opens in Excel / Google Sheets). Quotes every cell safely. */
export function guestsToCsv(rows) {
  // A leading = + - @ would make a spreadsheet treat the cell as a formula, so prefix it with '.
  const cell = (value) => {
    const text = String(value ?? '')
    const safe = /^[=+\-@]/.test(text) ? `'${text}` : text
    return `"${safe.replace(/"/g, '""')}"`
  }
  const header = ['Pass ID', 'Event', 'Guest', 'Email', 'Phone', 'Seats', 'Amount (INR)', 'Checked in at']
  const lines = rows.map((r) => [r.id, r.event, r.guest, r.email, r.phone, r.seats.join(' '), r.total, r.checkedInAt || ''].map(cell).join(','))
  return [header.map(cell).join(','), ...lines].join('\r\n')
}
