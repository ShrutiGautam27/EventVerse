import { createContext, useCallback, useContext, useMemo } from 'react'
import { useDispatch, useSelector, useStore as useReduxStore } from 'react-redux'
import {
  addBooking as addBookingAction,
  cancelBooking as cancelBookingAction,
  checkInBooking,
  createEvent as createEventAction,
  deleteEvent as deleteEventAction,
  seedDemo as seedDemoAction,
  updateBooking as updateBookingAction,
  updateEvent as updateEventAction,
  setDraft as setDraftAction,
  toggleWishlistItem,
} from '../store/eventVerseSlice'
import { useToast } from './ToastContext'

// Compatibility adapter: existing components can keep using useStore() unchanged.
const StoreContext = createContext(null)
export const useStore = () => useContext(StoreContext)

export function StoreProvider({ children }) {
  const dispatch = useDispatch()
  const reduxStore = useReduxStore()
  const { wishlist, bookings, draft, myEvents, checkIns } = useSelector((state) => state.eventVerse)
  const { showToast } = useToast()

  // Reads the wishlist at click time, so this callback stays the same between renders
  // (memoized EventCards then skip re-rendering when another card is saved).
  const toggleWishlist = useCallback((id) => {
    const wasSaved = reduxStore.getState().eventVerse.wishlist.includes(id)
    dispatch(toggleWishlistItem(id))
    showToast(wasSaved ? 'Removed from wishlist.' : 'Event saved to wishlist ❤️')
  }, [dispatch, reduxStore, showToast])

  const addBooking = useCallback((booking) => dispatch(addBookingAction(booking)), [dispatch])
  const updateBooking = useCallback((id, changes) => dispatch(updateBookingAction({ id, changes })), [dispatch])
  const cancelBooking = useCallback((id) => dispatch(cancelBookingAction(id)), [dispatch])
  const setDraft = useCallback((value) => dispatch(setDraftAction(value)), [dispatch])
  const checkIn = useCallback((id) => dispatch(checkInBooking({ id, at: new Date().toISOString() })), [dispatch])
  const createEvent = useCallback((event) => dispatch(createEventAction(event)), [dispatch])
  const updateEvent = useCallback((id, changes) => dispatch(updateEventAction({ id, changes })), [dispatch])
  const deleteEvent = useCallback((id) => dispatch(deleteEventAction(id)), [dispatch])
  const seedDemo = useCallback((data) => dispatch(seedDemoAction(data)), [dispatch])

  const value = useMemo(
    () => ({
      wishlist, toggleWishlist, bookings, addBooking, updateBooking, cancelBooking, draft, setDraft,
      checkIns, checkIn, myEvents, createEvent, updateEvent, deleteEvent, seedDemo,
    }),
    [wishlist, toggleWishlist, bookings, addBooking, updateBooking, cancelBooking, draft, setDraft,
      checkIns, checkIn, myEvents, createEvent, updateEvent, deleteEvent, seedDemo],
  )
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
}
