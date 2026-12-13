import { configureStore } from '@reduxjs/toolkit'
import eventVerseReducer from './eventVerseSlice'
import { KEYS, writeJSON } from '../utils/storage'

export const store = configureStore({
  reducer: { eventVerse: eventVerseReducer },
})

// Save each persisted part of the state to its own localStorage key when it changes.
// (Keys are the original EventVerse ones, so older saved data keeps working.)
const PERSISTED = [
  ['wishlist', KEYS.wishlist],
  ['bookings', KEYS.bookings],
  ['myEvents', KEYS.myEvents],
  ['checkIns', KEYS.checkIns],
]
const previous = Object.fromEntries(PERSISTED.map(([field]) => [field, store.getState().eventVerse[field]]))
store.subscribe(() => {
  const state = store.getState().eventVerse
  PERSISTED.forEach(([field, key]) => {
    if (state[field] !== previous[field]) {
      writeJSON(key, state[field])
      previous[field] = state[field]
    }
  })
})
