export const priceLabel = (price, free = 'FREE') => (price === 0 ? free : `₹${price}`)

/**
 * A friendly name for the signed-in user. Older demo accounts sometimes stored
 * an email in the name field ("shruti3006.beai25@…"), so fall back to the
 * letters before the first digit, dot or "@" and capitalise them ("Shruti").
 */
export const displayName = (user) => {
  if (!user) return ''
  const name = String(user.name || '').trim()
  if (name && !name.includes('@')) return name
  const source = name || String(user.email || '')
  const handle = source.split('@')[0].match(/^[A-Za-z]+/)?.[0] || source.split('@')[0] || 'Guest'
  return handle.charAt(0).toUpperCase() + handle.slice(1).toLowerCase()
}
export const firstName = (user) => displayName(user).split(' ')[0]
