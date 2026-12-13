/*
 * Password hashing with the browser's built-in Web Crypto API.
 *
 * PBKDF2 with SHA-256, a random 16-byte salt per account and 100,000 iterations.
 * Only the salt and the derived hash are stored, never the password itself, so
 * reading localStorage does not reveal it, and two people with the same password
 * get different hashes.
 */
export const PASSWORD_ALGORITHM = 'PBKDF2-SHA256'
export const PASSWORD_ITERATIONS = 100000

const toHex = (bytes) => Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')

const fromHex = (hex) => {
  const out = new Uint8Array(hex.length / 2)
  for (let i = 0; i < out.length; i += 1) out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16)
  return out
}

async function derive(password, salt, iterations) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, key, 256)
  return toHex(new Uint8Array(bits))
}

/** Returns { algorithm, iterations, salt, hash } to store instead of the password. */
export async function hashPassword(password, iterations = PASSWORD_ITERATIONS) {
  const salt = crypto.getRandomValues(new Uint8Array(16))
  return { algorithm: PASSWORD_ALGORITHM, iterations, salt: toHex(salt), hash: await derive(password, salt, iterations) }
}

export const isPasswordRecord = (v) =>
  !!v &&
  typeof v === 'object' &&
  v.algorithm === PASSWORD_ALGORITHM &&
  Number.isInteger(v.iterations) &&
  v.iterations > 0 &&
  /^[0-9a-f]{32}$/.test(v.salt) &&
  /^[0-9a-f]{64}$/.test(v.hash)

/** True when the password matches the stored record. Compares every character, not stopping early. */
export async function verifyPassword(password, record) {
  if (!isPasswordRecord(record)) return false
  const candidate = await derive(password, fromHex(record.salt), record.iterations)
  let diff = 0
  for (let i = 0; i < candidate.length; i += 1) diff |= candidate.charCodeAt(i) ^ record.hash.charCodeAt(i)
  return diff === 0
}
