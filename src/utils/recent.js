import { KEYS, readJSON, writeJSON } from './storage'

const MAX = 6
const isIdList = (v) => Array.isArray(v) && v.every((id) => typeof id === 'number' || typeof id === 'string')

export const getRecent = () => readJSON(KEYS.recent, [], isIdList)

/** Remembers an opened event (newest first, no duplicates, max 6). */
export function pushRecent(id) {
  const next = [id, ...getRecent().filter((x) => x !== id)].slice(0, MAX)
  writeJSON(KEYS.recent, next)
  return next
}
