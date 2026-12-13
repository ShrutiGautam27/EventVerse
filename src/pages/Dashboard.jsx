import { displayName } from '../utils/format'
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useEventFeed } from '../services/eventFeed'
import { useAuth } from '../context/AuthContext'
import { useStore } from '../context/StoreContext'
import { useToast } from '../context/ToastContext'
import EventCard from '../components/EventCard'
import FormField from '../components/FormField'
import Modal from '../components/Modal'
import Tabs from '../components/Tabs'
import { getRecent } from '../utils/recent'

export default function Dashboard() {
  const navigate = useNavigate()
  const { user, logout } = useAuth()
  const { bookings: allBookings, wishlist, cancelBooking, updateBooking } = useStore()
  // Only this user's passes (older passes saved before accounts were tracked have no owner and stay visible).
  const bookings = useMemo(
    () => allBookings.filter((b) => !b.ownerEmail || b.ownerEmail === user?.email),
    [allBookings, user?.email],
  )
  const { showToast } = useToast()
  const { events } = useEventFeed()
  const savedEvents = events.filter((e) => wishlist.includes(e.id))
  const [toCancel, setToCancel] = useState(null)
  const [toEdit, setToEdit] = useState(null)
  const [editForm, setEditForm] = useState({ name: '', phone: '' })
  const [editErrors, setEditErrors] = useState({})
  const totalSeats = bookings.reduce((sum, b) => sum + b.seats.length, 0)
  const totalSpent = bookings.reduce((sum, b) => sum + (Number(b.total) || 0), 0)
  // Recently opened events (stored in localStorage by the event details page)
  const recent = useMemo(
    () => getRecent().map((id) => events.find((e) => e.id === id)).filter(Boolean).slice(0, 3),
    [events],
  )

  const openEdit = (booking) => {
    setToEdit(booking)
    setEditForm({ name: booking.attendee ?? '', phone: booking.phone ?? '' })
    setEditErrors({})
  }

  const saveEdit = () => {
    const name = editForm.name.trim()
    const phone = editForm.phone.trim()
    const errors = {}
    if (name.length < 2) errors.name = 'Please enter your full name.'
    if (!/^\d{10}$/.test(phone)) errors.phone = 'Phone number must be exactly 10 digits.'
    setEditErrors(errors)
    if (Object.keys(errors).length) return
    updateBooking(toEdit.id, { attendee: name, phone })
    showToast(`Booking for ${toEdit.eventTitle} updated.`)
    setToEdit(null)
  }

  const onLogout = () => {
    logout()
    showToast('You have been logged out.')
    navigate('/')
  }

  const confirmCancel = () => {
    cancelBooking(toCancel.id)
    showToast(`Booking for ${toCancel.eventTitle} cancelled.`)
    setToCancel(null)
  }

  const passes = (
    <div id="myPasses" className="passes-grid">
      {bookings.length === 0 ? (
        <div className="empty-state">
          <h3>No passes yet 🎟</h3>
          <p>Register for an event to see your digital pass here.</p>
          <button type="button" className="primary-btn" onClick={() => navigate('/events')} style={{ marginTop: '16px' }}>
            Browse events <i className="fa-solid fa-arrow-right"></i>
          </button>
        </div>
      ) : (
        bookings.map((b) => (
          <div className="pass-card" key={b.id}>
            <span className="eyebrow">DIGITAL PASS</span>
            <h3>{b.eventTitle}</h3>
            <p>
              {b.date} · {b.time}
            </p>
            <p>
              <i className="fa-solid fa-location-dot"></i> {b.venue}
            </p>
            <div className="pass-card-footer">
              <span>
                Seats: <strong>{b.seats.join(', ')}</strong>
              </span>
              <div className="pass-card-actions">
                <button type="button" className="ev-edit-btn" onClick={() => openEdit(b)}>
                  Edit
                </button>
                <button type="button" className="ev-cancel-btn" onClick={() => setToCancel(b)}>
                  Cancel
                </button>
                <button type="button" className="view-event-btn" onClick={() => navigate(`/ticket/${b.id}`)}>
                  View Pass
                </button>
              </div>
            </div>
          </div>
        ))
      )}
    </div>
  )

  const saved = (
    <div id="wishlistEvents" className="events-grid">
      {savedEvents.length === 0 ? (
        <div className="empty-state">
          <h3>Your wishlist is empty ❤️</h3>
          <p>Save events you don't want to miss.</p>
        </div>
      ) : (
        savedEvents.map((event) => <EventCard key={event.id} event={event} />)
      )}
    </div>
  )

  return (
    <section id="dashboardPage" className="page active">
      <div className="dashboard-header">
        <div>
          <span className="eyebrow">MY EVENTVERSE</span>
          <h1 id="dashboardGreeting">Welcome back, {displayName(user)} 👋</h1>
          <p>Manage your saved events and digital passes.</p>
        </div>
        <div className="ev-header-actions">
          <button type="button" className="secondary-btn" onClick={() => navigate('/organizer')}>
            <i className="fa-solid fa-calendar-plus" aria-hidden="true"></i> Organizer
          </button>
          <button type="button" className="secondary-btn" onClick={() => navigate('/checkin')}>
            <i className="fa-solid fa-qrcode" aria-hidden="true"></i> Check-in
          </button>
          <button type="button" className="secondary-btn" onClick={onLogout}>
            <i className="fa-solid fa-right-from-bracket" aria-hidden="true"></i> Logout
          </button>
        </div>
      </div>

      <div className="dashboard-stats">
        <div className="stat-card">
          <i className="fa-solid fa-ticket"></i>
          <div>
            <strong id="passCount">{bookings.length}</strong>
            <span>My Passes</span>
          </div>
        </div>
        <div className="stat-card">
          <i className="fa-solid fa-heart"></i>
          <div>
            <strong id="savedCount">{wishlist.length}</strong>
            <span>Saved Events</span>
          </div>
        </div>
        <div className="stat-card">
          <i className="fa-solid fa-chair"></i>
          <div>
            <strong id="seatCount">{totalSeats}</strong>
            <span>Seats Booked</span>
          </div>
        </div>
        <div className="stat-card">
          <i className="fa-solid fa-indian-rupee-sign"></i>
          <div>
            <strong id="spentTotal">₹{totalSpent}</strong>
            <span>Total Spent</span>
          </div>
        </div>
      </div>

      <div className="dashboard-section">
        <Tabs
          tabs={[
            { id: 'passes', label: `My Passes (${bookings.length})`, content: passes },
            { id: 'wishlist', label: `Wishlist (${savedEvents.length})`, content: saved },
          ]}
        />
      </div>

      {recent.length > 0 && (
        <div className="dashboard-section ev-recent">
          <span className="eyebrow">PICK UP WHERE YOU LEFT OFF</span>
          <h2>Recently viewed</h2>
          <div className="events-grid" id="recentEvents">
            {recent.map((event) => <EventCard key={event.id} event={event} />)}
          </div>
        </div>
      )}

      <Modal
        open={!!toEdit}
        title="Edit booking details"
        onClose={() => setToEdit(null)}
        footer={
          <>
            <button type="button" className="ev-btn-ghost" onClick={() => setToEdit(null)}>
              Discard
            </button>
            <button type="button" className="primary-btn" onClick={saveEdit}>
              Save changes
            </button>
          </>
        }
      >
        <FormField label="Attendee name" value={editForm.name} error={editErrors.name} onChange={(e) => setEditForm({ ...editForm, name: e.target.value })} />
        <FormField label="Phone number" inputMode="numeric" value={editForm.phone} error={editErrors.phone} onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })} />
      </Modal>

      <Modal
        open={!!toCancel}
        title="Cancel this booking?"
        onClose={() => setToCancel(null)}
        footer={
          <>
            <button type="button" className="ev-btn-ghost" onClick={() => setToCancel(null)}>
              Keep pass
            </button>
            <button type="button" className="ev-btn-danger" onClick={confirmCancel}>
              Yes, cancel
            </button>
          </>
        }
      >
        This removes your pass for <strong>{toCancel?.eventTitle}</strong>
        {toCancel && ` (seats ${toCancel.seats.join(', ')})`}. You can book again later if seats are still free.
      </Modal>
    </section>
  )
}
