import { createSlice } from '@reduxjs/toolkit'
import { KEYS, readJSON } from '../utils/storage'

// Demo events use number ids; live (tm-...) and organizer (my-...) events use string ids.
const isIdList = (value) => Array.isArray(value) && value.every((id) => typeof id === 'number' || typeof id === 'string')
const isBookingList = (value) =>
  Array.isArray(value) && value.every((booking) => booking && typeof booking.id === 'string' && Array.isArray(booking.seats))
const isEventList = (value) =>
  Array.isArray(value) && value.every((e) => e && typeof e.id === 'string' && typeof e.title === 'string' && typeof e.date === 'string')
const isCheckInMap = (value) => Boolean(value) && typeof value === 'object' && !Array.isArray(value)

const eventVerseSlice = createSlice({
  name: 'eventVerse',
  initialState: {
    wishlist: readJSON(KEYS.wishlist, [], isIdList),
    bookings: readJSON(KEYS.bookings, [], isBookingList),
    // Events created in Organizer mode (saved in this browser)
    myEvents: readJSON(KEYS.myEvents, [], isEventList),
    // bookingId -> ISO time of check-in at the venue
    checkIns: readJSON(KEYS.checkIns, {}, isCheckInMap),
    // Selected seats are temporary and are intentionally not persisted.
    draft: null,
    // Cloud mode only: eventId -> seats sold to anyone (from the database, not persisted here).
    takenSeats: {},
  },
  reducers: {
    toggleWishlistItem(state, action) {
      const id = action.payload
      const index = state.wishlist.indexOf(id)
      if (index >= 0) state.wishlist.splice(index, 1)
      else state.wishlist.push(id)
    },
    addBooking(state, action) {
      state.bookings.push(action.payload)
    },
    updateBooking(state, action) {
      const { id, changes } = action.payload
      const booking = state.bookings.find((b) => b.id === id)
      if (booking) Object.assign(booking, changes)
    },
    cancelBooking(state, action) {
      state.bookings = state.bookings.filter((booking) => booking.id !== action.payload)
      delete state.checkIns[action.payload]
    },
    setDraft(state, action) {
      state.draft = action.payload
    },
    checkInBooking(state, action) {
      const { id, at } = action.payload
      if (!state.checkIns[id]) state.checkIns[id] = at
    },
    createEvent(state, action) {
      state.myEvents.push(action.payload)
    },
    updateEvent(state, action) {
      const { id, changes } = action.payload
      const event = state.myEvents.find((e) => e.id === id)
      if (event) Object.assign(event, changes)
    },
    // Adds the demo account's sample data; anything already there (same id) is left alone.
    seedDemo(state, action) {
      const { bookings = [], myEvents = [], checkIns = {}, wishlist = [] } = action.payload
      const bookingIds = new Set(state.bookings.map((b) => b.id))
      bookings.forEach((b) => { if (!bookingIds.has(b.id)) state.bookings.push(b) })
      const eventIds = new Set(state.myEvents.map((e) => e.id))
      myEvents.forEach((e) => { if (!eventIds.has(e.id)) state.myEvents.push(e) })
      Object.entries(checkIns).forEach(([id, at]) => { if (!state.checkIns[id]) state.checkIns[id] = at })
      wishlist.forEach((id) => { if (!state.wishlist.includes(id)) state.wishlist.push(id) })
    },
    // Cloud mode: replace parts of the state with what the database returned.
    hydrate(state, action) {
      Object.assign(state, action.payload)
    },
    // Cloud mode: forget the signed-in user's private data when they log out.
    clearPrivate(state) {
      state.bookings = []
      state.checkIns = {}
      state.wishlist = []
    },
    undoCheckIn(state, action) {
      delete state.checkIns[action.payload]
    },
    deleteEvent(state, action) {
      state.myEvents = state.myEvents.filter((e) => e.id !== action.payload)
      state.wishlist = state.wishlist.filter((id) => id !== action.payload)
    },
  },
})

export const {
  toggleWishlistItem, addBooking, updateBooking, cancelBooking, setDraft,
  checkInBooking, createEvent, updateEvent, deleteEvent, seedDemo, hydrate, clearPrivate, undoCheckIn,
} = eventVerseSlice.actions
export default eventVerseSlice.reducer
