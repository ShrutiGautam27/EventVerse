// Pass IDs, what the ticket QR encodes, and how the check-in page verifies it.
//
// Pass ID format:  EV-7K3M-9QX2-T
//   - 8 random characters from Crockford's Base32 alphabet (no I, L, O, U, so nothing looks alike),
//     made with crypto.getRandomValues: 32^8 ≈ 1.1 trillion possible IDs, checked for clashes.
//   - 1 check character (Crockford's mod-37 check symbol). It catches every single-character typo
//     and every swap of two neighbouring characters, so a mistyped or made-up ID is rejected
//     before we even look it up.
//
// QR payload:  EVENTVERSE:1|EV-7K3M-9QX2-T|<eventId>|<seats>|<signature>
//   The signature is a hash of the pass ID, event and seats. If anyone edits the QR to change
//   the event or the seats, it no longer matches the booking and the scanner says "tampered".
//   (Everything runs in the browser, so this protects against mistakes and casual edits;
//   a production system would sign passes on a server with a secret key.)

export const QR_PREFIX = 'EVENTVERSE:'
const QR_VERSION = '1'
const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ' // Crockford Base32
const CHECK_SYMBOLS = ALPHABET + '*~$=U' // mod-37 check symbols
const SALT = 'eventverse-pass-v1'

const LEGACY_ID = /^EV-\d{7}$/ // passes made by older versions of the app
const PASS_ID = /^EV-([0-9A-HJKMNP-TV-Z]{4})-([0-9A-HJKMNP-TV-Z]{4})-([0-9A-HJKMNP-TV-Z*~$=U])$/

/** Crockford mod-37 check symbol for a Base32 string. */
export function checkSymbol(body) {
  let rest = 0
  for (const ch of body) rest = (rest * 32 + ALPHABET.indexOf(ch)) % 37
  return CHECK_SYMBOLS[rest]
}

/** Builds a full pass ID from 8 Base32 characters: "7K3M9QX2" -> "EV-7K3M-9QX2-T". */
export const makePassId = (body) => `EV-${body.slice(0, 4)}-${body.slice(4, 8)}-${checkSymbol(body)}`

/** True for a well-formed pass ID whose check character matches (legacy IDs are accepted as-is). */
export function isValidPassId(id) {
  if (LEGACY_ID.test(id)) return true
  const match = PASS_ID.exec(id)
  return Boolean(match) && checkSymbol(match[1] + match[2]) === match[3]
}

function randomBody(random) {
  const bytes = new Uint8Array(8)
  random(bytes)
  return [...bytes].map((b) => ALPHABET[b % 32]).join('') // 256 is a multiple of 32, so no bias
}

/**
 * A new, unique pass ID. `existing` are IDs already in use; `random` fills a Uint8Array
 * (defaults to the browser's cryptographic generator).
 */
export function generatePassId(existing = [], random = (bytes) => crypto.getRandomValues(bytes)) {
  const taken = new Set(existing)
  // 1.1 trillion possible IDs, so a clash is astronomically rare; the cap only guards against a broken random source.
  for (let attempt = 0; attempt < 1000; attempt++) {
    const body = randomBody(random)
    // Keep IDs easy to read aloud and type: re-roll the rare ones whose check symbol is * ~ $ = U.
    if (!ALPHABET.includes(checkSymbol(body))) continue
    const id = makePassId(body)
    if (!taken.has(id)) return id
  }
  throw new Error('Could not create a unique pass ID')
}

/** Short hash (FNV-1a, 32-bit) shown as 7 Base32 characters. */
function hash(text) {
  let h = 0x811c9dc5
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 0x01000193) >>> 0
  }
  let out = ''
  for (let i = 0; i < 7; i++) {
    out += ALPHABET[h % 32]
    h = Math.floor(h / 32)
  }
  return out
}

const seatList = (seats) => [...seats].map(Number).sort((a, b) => a - b).join('.')

/** Signature tying a pass ID to its event and seats. */
export const signPass = (booking) => hash(`${SALT}|${booking.id}|${booking.eventId}|${seatList(booking.seats)}`)

/** What the ticket QR encodes for a booking. */
export const ticketPayload = (booking) =>
  [`${QR_PREFIX}${QR_VERSION}`, booking.id, booking.eventId, seatList(booking.seats), signPass(booking)].join('|')

/**
 * Tidies a typed pass ID: upper case, no spaces, dashes put back, and the look-alike letters
 * O -> 0 and I/L -> 1 fixed (Crockford's rules). "ev 7k3m 9qx2 t" -> "EV-7K3M-9QX2-T".
 */
export function normalizePassId(raw) {
  const value = String(raw ?? '').trim().toUpperCase()
  if (LEGACY_ID.test(value)) return value
  const compact = value.replace(/[\s-]/g, '')
  if (!compact.startsWith('EV')) return value
  const chars = compact.slice(2).replace(/O/g, '0').replace(/[IL]/g, '1')
  return chars.length === 9 ? `EV-${chars.slice(0, 4)}-${chars.slice(4, 8)}-${chars[8]}` : value
}

/**
 * Reads a scanned QR value or a typed pass ID.
 * Returns { id, data } where data = { eventId, seats, signature } only for a signed QR.
 */
export function parseTicketCode(raw) {
  const value = String(raw ?? '').trim()
  if (!value) return { id: '' }
  const body = value.toUpperCase().startsWith(QR_PREFIX) ? value.slice(QR_PREFIX.length) : value
  const parts = body.split('|')
  if (parts[0] === QR_VERSION && parts.length === 5) {
    const [, id, eventId, seats, signature] = parts
    return { id: normalizePassId(id), data: { eventId, seats, signature } }
  }
  return { id: normalizePassId(body) }
}

/**
 * Checks a code at the gate.
 * Status: empty | invalid | not-found | tampered | wrong-event | already | valid.
 * `gateEventId` (optional) limits check-in to one event.
 */
export function verifyTicket(raw, bookings, checkIns, gateEventId = null) {
  const { id, data } = parseTicketCode(raw)
  if (!id) return { status: 'empty' }
  if (!isValidPassId(id)) return { status: 'invalid', id }
  const booking = bookings.find((b) => b.id.toUpperCase() === id)
  if (!booking) return { status: 'not-found', id }
  if (data && (data.eventId !== String(booking.eventId) || data.seats !== seatList(booking.seats) || data.signature !== signPass(booking))) {
    return { status: 'tampered', booking }
  }
  if (gateEventId != null && gateEventId !== '' && String(booking.eventId) !== String(gateEventId)) {
    return { status: 'wrong-event', booking }
  }
  if (checkIns[booking.id]) return { status: 'already', booking, at: checkIns[booking.id] }
  return { status: 'valid', booking }
}
