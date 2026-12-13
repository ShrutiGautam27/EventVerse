import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useStore } from '../context/StoreContext'
import { useToast } from '../context/ToastContext'
import FormField from '../components/FormField'
import Modal from '../components/Modal'
import Tabs from '../components/Tabs'
import { CATEGORIES, EMPTY_FORM, ZONES, buildAnalytics, buildGuestList, eventToForm, formToEvent, guestsToCsv, todayIso, validateEvent } from '../utils/organizer'

/** Organizer mode: create / edit / delete your own events and see how they are selling. */
export default function Organizer() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const { myEvents, createEvent, updateEvent, deleteEvent, bookings, checkIns, refresh } = useStore()
  // Cloud mode: get the latest bookings and check-ins for your events.
  useEffect(() => { refresh?.() }, [refresh])
  const { showToast } = useToast()
  const [form, setForm] = useState(EMPTY_FORM)
  const [errors, setErrors] = useState({})
  const [editingId, setEditingId] = useState(null)
  const [toDelete, setToDelete] = useState(null)
  const titleRef = useRef(null)

  const mine = useMemo(() => myEvents.filter((e) => e.ownerEmail === user.email), [myEvents, user.email])
  const stats = useMemo(() => buildAnalytics(mine, bookings), [mine, bookings])
  const guests = useMemo(() => buildGuestList(mine, bookings, checkIns), [mine, bookings, checkIns])
  const [guestFilter, setGuestFilter] = useState('')
  const shownGuests = guestFilter ? guests.filter((g) => g.eventId === guestFilter) : guests
  const arrived = shownGuests.filter((g) => g.checkedInAt).length

  const downloadCsv = () => {
    const blob = new Blob(['\ufeff' + guestsToCsv(shownGuests)], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'eventverse-guest-list.csv'
    document.body.appendChild(a)
    a.click()
    a.remove()
    URL.revokeObjectURL(url)
    showToast('Guest list downloaded 📄')
  }

  const set = (field) => (e) => setForm({ ...form, [field]: e.target.value })

  const reset = () => {
    setForm(EMPTY_FORM)
    setErrors({})
    setEditingId(null)
  }

  const submit = (e) => {
    e.preventDefault()
    const found = validateEvent(form)
    setErrors(found)
    if (Object.keys(found).length) {
      showToast('Please fix the highlighted fields.')
      return
    }
    if (editingId) {
      const { id: _id, ...changes } = formToEvent(form, { id: editingId, user })
      updateEvent(editingId, changes)
      showToast(`“${changes.title}” updated.`)
    } else {
      const event = formToEvent(form, { id: `my-${Date.now()}`, user })
      createEvent(event)
      showToast(`“${event.title}” is live on Discover 🎉`)
    }
    reset()
  }

  const startEdit = (event) => {
    setForm(eventToForm(event))
    setErrors({})
    setEditingId(event.id)
    titleRef.current?.focus()
    titleRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'center' })
  }

  const confirmDelete = () => {
    deleteEvent(toDelete.id)
    if (editingId === toDelete.id) reset()
    showToast(`“${toDelete.title}” deleted.`)
    setToDelete(null)
  }

  const formCard = (
    <form className="ev-org-form" onSubmit={submit} noValidate aria-labelledby="orgFormTitle">
      <h2 id="orgFormTitle">{editingId ? 'Edit event' : 'Create an event'}</h2>
      <div className="form-grid">
        <FormField ref={titleRef} className="form-group ev-span-2" id="orgTitle" label="Event title" value={form.title} onChange={set('title')} error={errors.title} placeholder="e.g. Sunday Jazz Brunch" />
        <FormField as="select" className="form-group" id="orgCategory" label="Category" value={form.category} onChange={set('category')}>
          {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
        </FormField>
        <FormField as="select" className="form-group" id="orgZone" label="Location" value={form.zone} onChange={set('zone')}>
          {ZONES.map((z) => <option key={z}>{z}</option>)}
        </FormField>
        <FormField className="form-group" id="orgDate" label="Date" type="date" min={todayIso()} value={form.date} onChange={set('date')} error={errors.date} />
        <FormField className="form-group" id="orgTime" label="Start time" type="time" value={form.time} onChange={set('time')} error={errors.time} />
        <FormField className="form-group" id="orgVenue" label="Venue" value={form.venue} onChange={set('venue')} error={errors.venue} placeholder="e.g. Sector 17 Plaza" />
        <FormField className="form-group" id="orgPrice" label="Price (₹)" type="number" min="0" step="1" inputMode="numeric" value={form.price} onChange={set('price')} error={errors.price} hint="0 means free entry." />
        <FormField className="form-group ev-span-2" id="orgImage" label="Image link (optional)" type="url" value={form.image} onChange={set('image')} error={errors.image} placeholder="https://…" hint="Leave empty to use a default picture." />
        <FormField as="textarea" rows={3} className="form-group ev-span-2" id="orgDescription" label="Description" value={form.description} onChange={set('description')} error={errors.description} placeholder="What should people expect?" />
      </div>
      <div className="ev-org-actions">
        {editingId && <button type="button" className="ev-btn-ghost" onClick={reset}>Cancel edit</button>}
        <button type="submit" className="primary-btn">{editingId ? 'Save changes' : 'Publish event'}</button>
      </div>
    </form>
  )

  const list = (
    <div id="myEventsList" className="ev-org-list">
      {mine.length === 0 ? (
        <div className="empty-state">
          <h3>No events yet 🎤</h3>
          <p>Create your first event and it will appear on Discover, the Calendar and the Map.</p>
        </div>
      ) : (
        mine.map((event) => (
          <div className="ev-org-item" key={event.id}>
            <img src={event.image} alt="" loading="lazy" />
            <div>
              <span className="eyebrow">{event.category} · {event.zone}</span>
              <h3>{event.title}</h3>
              <p>{event.displayDate} · {event.time} · {event.price === 0 ? 'Free' : `₹${event.price}`}</p>
            </div>
            <div className="pass-card-actions">
              <button type="button" className="view-event-btn" onClick={() => navigate(`/events/${event.id}`)}>View</button>
              <button type="button" className="ev-edit-btn" onClick={() => startEdit(event)} aria-label={`Edit ${event.title}`}>Edit</button>
              <button type="button" className="ev-cancel-btn" onClick={() => setToDelete(event)} aria-label={`Delete ${event.title}`}>Delete</button>
            </div>
          </div>
        ))
      )}
    </div>
  )

  const analytics = (
    <div id="organizerAnalytics">
      <div className="dashboard-stats">
        <div className="stat-card"><i className="fa-solid fa-calendar-plus" aria-hidden="true"></i><div><strong id="orgEventCount">{mine.length}</strong><span>Events</span></div></div>
        <div className="stat-card"><i className="fa-solid fa-ticket" aria-hidden="true"></i><div><strong id="orgBookingCount">{stats.totals.bookings}</strong><span>Bookings</span></div></div>
        <div className="stat-card"><i className="fa-solid fa-chair" aria-hidden="true"></i><div><strong id="orgSeatCount">{stats.totals.seats}</strong><span>Seats sold</span></div></div>
        <div className="stat-card"><i className="fa-solid fa-indian-rupee-sign" aria-hidden="true"></i><div><strong id="orgRevenue">₹{stats.totals.revenue}</strong><span>Revenue</span></div></div>
      </div>
      <p className="ev-muted" id="orgTopCategory">
        Top category: <strong>{stats.topCategory ? `${stats.topCategory.name} (${stats.topCategory.seats} seats)` : 'no bookings yet'}</strong>
      </p>
      {stats.rows.length > 0 && (
        <figure className="ev-bars">
          <figcaption>Seats sold per event</figcaption>
          <ul>
            {stats.rows.map((row) => (
              <li key={row.id}>
                <span className="ev-bar-label">{row.title}</span>
                <span className="ev-bar-track" aria-hidden="true">
                  <span className="ev-bar-fill" style={{ width: `${(row.seats / stats.maxSeats) * 100}%` }}></span>
                </span>
                <span className="ev-bar-value">{row.seats} seats · {row.bookings} {row.bookings === 1 ? 'booking' : 'bookings'} · ₹{row.revenue}</span>
              </li>
            ))}
          </ul>
        </figure>
      )}
    </div>
  )

  const guestList = (
    <div id="organizerGuests">
      {guests.length === 0 ? (
        <div className="empty-state"><p>No one has booked your events yet. Guests appear here as soon as they do.</p></div>
      ) : (
        <>
          <div className="ev-guest-toolbar">
            <label className="ev-guest-filter">
              <span>Event</span>
              <select value={guestFilter} onChange={(e) => setGuestFilter(e.target.value)}>
                <option value="">All my events</option>
                {mine.map((e) => <option key={e.id} value={String(e.id)}>{e.title}</option>)}
              </select>
            </label>
            <p className="ev-muted" id="orgGuestSummary"><strong>{arrived}</strong> of {shownGuests.length} passes checked in</p>
            <button type="button" className="secondary-btn" onClick={downloadCsv} disabled={shownGuests.length === 0}>
              <i className="fa-solid fa-file-csv" aria-hidden="true"></i> Download CSV
            </button>
          </div>
          <div className="ev-table-wrap">
            <table className="ev-guest-table">
              <caption className="ev-sr-only">Guest list</caption>
              <thead><tr><th scope="col">Guest</th><th scope="col">Event</th><th scope="col">Seats</th><th scope="col">Pass ID</th><th scope="col">Status</th></tr></thead>
              <tbody>
                {shownGuests.map((g) => (
                  <tr key={g.id}>
                    <th scope="row">{g.guest}<small>{g.phone}</small></th>
                    <td>{g.event}</td>
                    <td>{g.seats.join(', ')}</td>
                    <td><code>{g.id}</code></td>
                    <td>{g.checkedInAt
                      ? <span className="ev-pill ok">✔ In at {new Date(g.checkedInAt).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}</span>
                      : <span className="ev-pill">Not yet</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  )

  return (
    <section id="organizerPage" className="page active">
      <div className="page-header">
        <div>
          <span className="eyebrow">ORGANIZER MODE</span>
          <h1>Host your own events</h1>
          <p>Publish an event in a minute. It shows up on Discover, the Calendar and the Map straight away.</p>
        </div>
        <button type="button" className="secondary-btn" onClick={() => navigate('/checkin')}>
          <i className="fa-solid fa-qrcode" aria-hidden="true"></i> Check-in guests
        </button>
      </div>

      {formCard}

      <div className="dashboard-section">
        <Tabs tabs={[
          { id: 'org-events', label: `My events (${mine.length})`, content: list },
          { id: 'org-analytics', label: 'Analytics', content: analytics },
          { id: 'org-guests', label: `Guest list (${guests.length})`, content: guestList },
        ]} />
      </div>

      <Modal
        open={!!toDelete}
        title="Delete this event?"
        onClose={() => setToDelete(null)}
        footer={
          <>
            <button type="button" className="ev-btn-ghost" onClick={() => setToDelete(null)}>Keep event</button>
            <button type="button" className="ev-btn-danger" onClick={confirmDelete}>Yes, delete</button>
          </>
        }
      >
        <strong>{toDelete?.title}</strong> will be removed from Discover, the Calendar and the Map. Passes already booked stay in guests' dashboards.
      </Modal>
    </section>
  )
}
