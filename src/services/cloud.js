/*
 * Optional cloud database (Supabase).
 *
 * When VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY are set, accounts, passes,
 * organizer events, check-ins and wishlists are stored in Supabase (PostgreSQL,
 * see supabase/schema.sql). Without them the app keeps everything in the browser,
 * exactly as before. The anon key is meant to be public: Row Level Security in
 * the database decides what each signed-in user may read or change.
 *
 * The Supabase library is loaded only when the cloud is configured.
 */
const URL = import.meta.env.VITE_SUPABASE_URL
const KEY = import.meta.env.VITE_SUPABASE_ANON_KEY

export const cloudEnabled = Boolean(URL && KEY)

let clientPromise = null
export function getCloud() {
  if (!cloudEnabled) return Promise.resolve(null)
  clientPromise ||= import('@supabase/supabase-js').then(({ createClient }) => createClient(URL, KEY))
  return clientPromise
}

const must = ({ data, error }) => {
  if (error) throw error
  return data
}

export const toUser = (authUser) =>
  authUser && {
    id: authUser.id,
    email: authUser.email,
    name: authUser.user_metadata?.name || authUser.email.split('@')[0],
  }

// ---------- auth ----------

/** Returns { user } when signed in, { needsConfirmation } when the e-mail must be confirmed first, or { error }. */
export async function cloudSignUp({ name, email, password }) {
  const db = await getCloud()
  const { data, error } = await db.auth.signUp({ email, password, options: { data: { name } } })
  if (error) return { error: error.message }
  // With "Confirm email" switched on, Supabase returns no session until the link is clicked.
  // An already registered e-mail also comes back without identities.
  if (!data.user?.identities?.length) return { error: 'This e-mail already has an account. Please log in.' }
  if (!data.session) return { needsConfirmation: true }
  return { user: toUser(data.user) }
}

export async function cloudSignIn(email, password) {
  const db = await getCloud()
  const { data, error } = await db.auth.signInWithPassword({ email, password })
  if (error) return /confirm/i.test(error.message) ? { needsConfirmation: true } : { error: error.message }
  return { user: toUser(data.user) }
}

export async function cloudSignOut() {
  const db = await getCloud()
  await db?.auth.signOut()
}

export async function cloudCurrentUser() {
  const db = await getCloud()
  if (!db) return null
  const { data } = await db.auth.getSession()
  return toUser(data.session?.user) || null
}

export async function onCloudAuthChange(callback) {
  const db = await getCloud()
  if (!db) return () => {}
  const { data } = db.auth.onAuthStateChange((_event, session) => callback(toUser(session?.user) || null))
  return () => data.subscription.unsubscribe()
}

// ---------- rows <-> app objects ----------

// Demo events use number ids; the database stores every event id as text.
const appEventId = (id) => (/^\d+$/.test(id) ? Number(id) : id)

const rowToBooking = (row) => ({ ...row.data, id: row.id, eventId: appEventId(row.event_id), seats: row.seats })
const rowToEvent = (row) => ({ ...row.data, id: row.id })

// ---------- reads ----------

/** Everything anyone can see: published events and which seats are taken. */
export async function loadPublic() {
  const db = await getCloud()
  const [events, seats] = await Promise.all([
    db.from('events').select('id, data').order('created_at').then(must),
    db.from('booking_seats').select('event_id, seat').then(must),
  ])
  const takenSeats = {}
  seats.forEach(({ event_id, seat }) => { (takenSeats[event_id] ||= []).push(seat) })
  return { myEvents: events.map(rowToEvent), takenSeats }
}

/** The signed-in user's passes (and passes for events they host), check-ins and wishlist. */
export async function loadPrivate() {
  const db = await getCloud()
  const [bookings, checkIns, wishlist] = await Promise.all([
    db.from('bookings').select('id, event_id, seats, data').order('created_at').then(must),
    db.from('check_ins').select('booking_id, checked_at').then(must),
    db.from('wishlist').select('event_id').order('added_at').then(must),
  ])
  return {
    bookings: bookings.map(rowToBooking),
    checkIns: Object.fromEntries(checkIns.map((c) => [c.booking_id, c.checked_at])),
    wishlist: wishlist.map((w) => appEventId(w.event_id)),
  }
}

// ---------- writes ----------

const bookingData = ({ id: _id, eventId: _eventId, seats: _seats, ...rest }) => rest
const eventData = ({ id: _id, ...rest }) => rest

/** Saves a pass and its seats in one transaction. Throws an error with code 'SEAT_TAKEN' on a clash. */
export async function cloudBook(booking) {
  const db = await getCloud()
  const { error } = await db.rpc('book_seats', {
    p_id: booking.id,
    p_event_id: String(booking.eventId),
    p_seats: booking.seats,
    p_data: bookingData(booking),
  })
  if (error) {
    const err = new Error(error.message)
    err.code = /SEAT_TAKEN/.test(error.message) ? 'SEAT_TAKEN' : 'FAILED'
    throw err
  }
}

export const cloudUpdateBooking = async (booking) =>
  must(await (await getCloud()).from('bookings').update({ data: bookingData(booking) }).eq('id', booking.id))

export const cloudCancelBooking = async (id) =>
  must(await (await getCloud()).from('bookings').delete().eq('id', id))

export const cloudCheckIn = async (bookingId) =>
  must(await (await getCloud()).from('check_ins').insert({ booking_id: bookingId }))

export const cloudSaveEvent = async (event) =>
  must(await (await getCloud()).from('events').upsert({ id: event.id, data: eventData(event) }))

export const cloudDeleteEvent = async (id) =>
  must(await (await getCloud()).from('events').delete().eq('id', id))

export async function cloudSetWishlist(eventId, saved) {
  const db = await getCloud()
  const id = String(eventId)
  if (!saved) return must(await db.from('wishlist').delete().eq('event_id', id))
  const { error } = await db.from('wishlist').insert({ event_id: id })
  if (error && error.code !== '23505') throw error // 23505: already saved
}
