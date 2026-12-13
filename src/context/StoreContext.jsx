import { createContext, useCallback, useContext, useEffect, useMemo } from 'react'
import { useDispatch, useSelector, useStore as useReduxStore } from 'react-redux'
import {
  addBooking as addBookingAction,
  cancelBooking as cancelBookingAction,
  checkInBooking,
  clearPrivate,
  createEvent as createEventAction,
  deleteEvent as deleteEventAction,
  hydrate,
  seedDemo as seedDemoAction,
  undoCheckIn,
  updateBooking as updateBookingAction,
  updateEvent as updateEventAction,
  setDraft as setDraftAction,
  toggleWishlistItem,
} from '../store/eventVerseSlice'
import { useToast } from './ToastContext'
import { useAuth } from './AuthContext'
import {
  cloudBook, cloudCancelBooking, cloudCheckIn, cloudDeleteEvent, cloudEnabled, cloudSaveEvent,
  cloudSetWishlist, cloudUpdateBooking, loadPrivate, loadPublic,
} from '../services/cloud'

// Compatibility adapter: existing components can keep using useStore() unchanged.
// In cloud mode every change is also written to the database (see services/cloud.js).
const StoreContext = createContext(null)
export const useStore = () => useContext(StoreContext)

export function StoreProvider({ children }) {
  const dispatch = useDispatch()
  const reduxStore = useReduxStore()
  const { wishlist, bookings, draft, myEvents, checkIns, takenSeats } = useSelector((state) => state.eventVerse)
  const { showToast } = useToast()
  const { user } = useAuth()
  // Signed in to a real cloud account (the demo account always stays in this browser).
  const cloudUserId = cloudEnabled && user?.id ? user.id : null

  const cloudFailed = useCallback((err) => {
    console.error(err)
    showToast('Could not save to the database. Please check your connection and try again.')
  }, [showToast])

  // Loads the latest data from the database: public events and taken seats always,
  // the user's own passes, check-ins and wishlist when signed in.
  const refresh = useCallback(async () => {
    if (!cloudEnabled) return
    try {
      const pub = await loadPublic()
      const priv = cloudUserId ? await loadPrivate() : null
      // The demo account's hosted event lives only in this browser; keep it next to the database's events.
      const demoEvents = reduxStore.getState().eventVerse.myEvents.filter((e) => e.id.startsWith('my-demo'))
      dispatch(hydrate({ ...pub, myEvents: [...pub.myEvents, ...demoEvents], ...(priv || {}) }))
    } catch (err) {
      console.error(err)
      showToast('Could not load data from the database.')
    }
  }, [cloudUserId, dispatch, reduxStore, showToast])

  useEffect(() => {
    if (!cloudEnabled) return
    if (!cloudUserId && !user) dispatch(clearPrivate()) // logged out: drop the last user's passes
    refresh()
  }, [cloudUserId, user, refresh, dispatch])

  // Reads the wishlist at click time, so this callback stays the same between renders
  // (memoized EventCards then skip re-rendering when another card is saved).
  const toggleWishlist = useCallback((id) => {
    const wasSaved = reduxStore.getState().eventVerse.wishlist.includes(id)
    dispatch(toggleWishlistItem(id))
    showToast(wasSaved ? 'Removed from wishlist.' : 'Event saved to wishlist ❤️')
    if (cloudUserId) cloudSetWishlist(id, !wasSaved).catch(cloudFailed)
  }, [dispatch, reduxStore, showToast, cloudUserId, cloudFailed])

  /** Resolves to { ok: true } or { ok: false, reason: 'SEAT_TAKEN' | 'FAILED' }. */
  const addBooking = useCallback(async (booking) => {
    if (cloudUserId) {
      try {
        await cloudBook(booking)
      } catch (err) {
        if (err.code !== 'SEAT_TAKEN') cloudFailed(err)
        refresh()
        return { ok: false, reason: err.code }
      }
    }
    dispatch(addBookingAction(booking))
    return { ok: true }
  }, [dispatch, cloudUserId, cloudFailed, refresh])

  const updateBooking = useCallback((id, changes) => {
    dispatch(updateBookingAction({ id, changes }))
    if (cloudUserId) {
      const booking = reduxStore.getState().eventVerse.bookings.find((b) => b.id === id)
      if (booking) cloudUpdateBooking(booking).catch(cloudFailed)
    }
  }, [dispatch, reduxStore, cloudUserId, cloudFailed])

  const cancelBooking = useCallback((id) => {
    dispatch(cancelBookingAction(id))
    if (cloudUserId) cloudCancelBooking(id).then(refresh, cloudFailed)
  }, [dispatch, cloudUserId, cloudFailed, refresh])

  const setDraft = useCallback((value) => dispatch(setDraftAction(value)), [dispatch])

  const checkIn = useCallback((id) => {
    dispatch(checkInBooking({ id, at: new Date().toISOString() }))
    if (cloudUserId) {
      cloudCheckIn(id).catch((err) => {
        dispatch(undoCheckIn(id))
        console.error(err)
        showToast(err.code === '23505' ? 'This pass was already checked in.' : "Only the event's organizer can check this pass in.")
      })
    }
  }, [dispatch, cloudUserId, showToast])

  const createEvent = useCallback((event) => {
    dispatch(createEventAction(event))
    if (cloudUserId) cloudSaveEvent(event).catch(cloudFailed)
  }, [dispatch, cloudUserId, cloudFailed])

  const updateEvent = useCallback((id, changes) => {
    dispatch(updateEventAction({ id, changes }))
    if (cloudUserId) {
      const event = reduxStore.getState().eventVerse.myEvents.find((e) => e.id === id)
      if (event) cloudSaveEvent(event).catch(cloudFailed)
    }
  }, [dispatch, reduxStore, cloudUserId, cloudFailed])

  const deleteEvent = useCallback((id) => {
    dispatch(deleteEventAction(id))
    if (cloudUserId) cloudDeleteEvent(id).catch(cloudFailed)
  }, [dispatch, cloudUserId, cloudFailed])

  const seedDemo = useCallback((data) => dispatch(seedDemoAction(data)), [dispatch])

  const value = useMemo(
    () => ({
      wishlist, toggleWishlist, bookings, addBooking, updateBooking, cancelBooking, draft, setDraft,
      checkIns, checkIn, myEvents, createEvent, updateEvent, deleteEvent, seedDemo, takenSeats, refresh,
    }),
    [wishlist, toggleWishlist, bookings, addBooking, updateBooking, cancelBooking, draft, setDraft,
      checkIns, checkIn, myEvents, createEvent, updateEvent, deleteEvent, seedDemo, takenSeats, refresh],
  )
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
}
