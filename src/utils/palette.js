export const PAGES = [
  { id: 'p-home', label: 'Home', hint: 'Page', to: '/', icon: 'fa-house' },
  { id: 'p-discover', label: 'Discover events', hint: 'Page', to: '/events', icon: 'fa-compass' },
  { id: 'p-calendar', label: 'Calendar', hint: 'Page', to: '/calendar', icon: 'fa-calendar' },
  { id: 'p-map', label: 'Tricity map', hint: 'Page', to: '/map', icon: 'fa-map-location-dot' },
  { id: 'p-passes', label: 'My passes & wishlist', hint: 'Page', to: '/dashboard', icon: 'fa-ticket' },
  { id: 'p-organizer', label: 'Organizer mode', hint: 'Page', to: '/organizer', icon: 'fa-calendar-plus' },
  { id: 'p-checkin', label: 'Check-in guests', hint: 'Page', to: '/checkin', icon: 'fa-qrcode' },
  { id: 'p-about', label: 'About', hint: 'Page', to: '/about', icon: 'fa-circle-info' },
]

export function searchPalette(query, events, limit = 8) {
  const q = query.toLowerCase().trim()
  const pages = PAGES.filter((p) => !q || p.label.toLowerCase().includes(q))
  const matches = events
    .filter((e) => q && [e.title, e.category, e.venue, e.city].some((v) => String(v ?? '').toLowerCase().includes(q)))
    .map((e) => ({ id: `e-${e.id}`, label: e.title, hint: `${e.category} · ${e.displayDate}`, to: `/events/${e.id}`, icon: 'fa-ticket' }))
  return [...matches, ...pages].slice(0, limit)
}
