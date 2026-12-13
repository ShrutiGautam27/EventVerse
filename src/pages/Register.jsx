import { useState } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router-dom'
import { events as demoEvents } from '../data/events'
import { useEventFeed } from '../services/eventFeed'
import { useStore } from '../context/StoreContext'
import { useToast } from '../context/ToastContext'
import NotFound from './NotFound'
import FormField from '../components/FormField'
import { useAuth } from '../context/AuthContext'
import { generatePassId } from '../utils/ticketCode'

export default function Register() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { draft, setDraft, addBooking, bookings } = useStore()
  const { user } = useAuth()
  const { showToast } = useToast()
  const [form, setForm] = useState({ name: '', email: '', phone: '', city: '', terms: false })
  const [submitted, setSubmitted] = useState(false)
  const [errors, setErrors] = useState({})

  // Live + organizer events come from the feed; the demo list is a fallback while it loads.
  const { events } = useEventFeed()
  const event = events.find((e) => String(e.id) === id) || demoEvents.find((e) => String(e.id) === id)
  if (!event) return <NotFound />
  // No seat selection (e.g. page refreshed) -> back to the event's seat page
  if (!submitted && (!draft || draft.eventId !== event.id)) return <Navigate to={`/events/${event.id}`} replace />

  const seats = draft ? draft.seats : []
  const total = seats.length * event.price
  const set = (field) => (e) => setForm({ ...form, [field]: e.target.type === 'checkbox' ? e.target.checked : e.target.value })

  const submit = async (e) => {
    e.preventDefault()
    const name = form.name.trim()
    const phone = form.phone.trim()
    const nextErrors = {}
    if (name.length < 2) nextErrors.name = 'Please enter your full name.'
    if (!/^\d{10}$/.test(phone)) nextErrors.phone = 'Phone number must be exactly 10 digits.'
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length) return showToast('Please enter valid details.')

    // Someone may have booked the same seats since they were picked (another tab, the demo data…)
    const sold = new Set(bookings.filter((b) => String(b.eventId) === String(event.id)).flatMap((b) => b.seats))
    const clash = seats.filter((s) => sold.has(s))
    if (clash.length) {
      showToast(`Seat ${clash.join(', ')} was just booked. Please pick again.`)
      setDraft(null)
      return navigate(`/events/${event.id}`)
    }

    const booking = {
      // Random, unique and with a check character, e.g. EV-7K3M-9QX2-T (see utils/ticketCode.js)
      id: generatePassId(bookings.map((b) => b.id)),
      eventId: event.id,
      eventTitle: event.title,
      date: event.displayDate,
      time: event.time,
      venue: event.venue,
      seats: [...seats],
      attendee: name,
      email: form.email.trim(),
      phone,
      city: form.city.trim(),
      total,
      ownerEmail: user?.email || '',
      bookedAt: new Date().toISOString(),
    }
    setSubmitted(true)
    const saved = await addBooking(booking)
    if (!saved.ok) {
      setSubmitted(false)
      if (saved.reason !== 'SEAT_TAKEN') return // a toast already explained the problem
      showToast('One of these seats was just booked by someone else. Please pick again.')
      setDraft(null)
      return navigate(`/events/${event.id}`)
    }
    setDraft(null)
    navigate(`/ticket/${booking.id}`)
  }

  return (
    <section id="registerPage" className="page active">
      <div className="form-page">
        <div className="form-intro">
          <span className="eyebrow">COMPLETE YOUR BOOKING</span>
          <h1>Almost there!</h1>
          <p>Enter your details to generate your digital EventVerse pass.</p>

          <div className="booking-summary" id="bookingSummary">
            <strong>{event.title}</strong>
            <p style={{ color: 'var(--muted)', fontSize: '.8rem', marginTop: '7px' }}>
              {event.displayDate} · {event.time}
              <br />
              {event.venue}
            </p>
            <div style={{ marginTop: '15px', display: 'flex', justifyContent: 'space-between', fontSize: '.8rem' }}>
              <span>Seats: {seats.join(', ')}</span>
              <strong>{total === 0 ? 'FREE' : '₹' + total}</strong>
            </div>
          </div>
        </div>

        <form className="registration-form" id="registrationForm" onSubmit={submit}>
          <h2>Attendee details</h2>

          <div className="form-grid">
            <FormField
              className="form-group" id="regName" label="Full Name" type="text" required autoComplete="name"
              placeholder="Enter your name" value={form.name} onChange={set('name')} error={errors.name}
            />
            <FormField
              className="form-group" id="regEmail" label="Email Address" type="email" required autoComplete="email"
              placeholder="you@example.com" value={form.email} onChange={set('email')}
            />
            <FormField
              className="form-group" id="regPhone" label="Phone Number" type="tel" inputMode="numeric" pattern="[0-9]{10}" maxLength={10}
              required autoComplete="tel-national" placeholder="10 digit number" value={form.phone} onChange={set('phone')}
              error={errors.phone} hint="We'll only use this for event updates."
            />
            <FormField
              className="form-group" id="regCity" label="City" type="text" required autoComplete="address-level2"
              placeholder="Your city" value={form.city} onChange={set('city')}
            />
          </div>

          <label className="checkbox-row">
            <input type="checkbox" id="terms" required checked={form.terms} onChange={set('terms')} />
            <span>I agree to the EventVerse terms and event guidelines.</span>
          </label>

          <button className="primary-btn full-btn" type="submit">
            Confirm Registration <i className="fa-solid fa-arrow-right"></i>
          </button>
        </form>
      </div>
    </section>
  )
}
