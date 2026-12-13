import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useEventFeed } from '../services/eventFeed'
import { useTheme } from '../context/ThemeContext'
import { getEventStart } from '../utils/eventDates'

const AREAS = [
  { id: 'chandigarh', name: 'Chandigarh', kind: 'area', lat: 30.7333, lng: 76.7794, detail: 'City centre · Chandigarh' },
  { id: 'panchkula', name: 'Panchkula', kind: 'area', lat: 30.6942, lng: 76.8606, detail: 'Panchkula city centre' },
  { id: 'mohali', name: 'Mohali', kind: 'area', lat: 30.7046, lng: 76.7179, detail: 'SAS Nagar · Mohali' },
]

const CITY_CENTRES = {
  Chandigarh: [30.7333, 76.7794],
  Panchkula: [30.6942, 76.8606],
  Mohali: [30.7046, 76.7179],
  Tricity: [30.7333, 76.7794],
}

function venueCoordinates(event, index) {
  const venue = `${event.venue} ${event.city} ${event.zone}`.toLowerCase()
  // Use known local landmarks/sectors where the event data identifies one.
  if (venue.includes('chitkara')) return [30.5162, 76.6595] // Chitkara University, Rajpura campus area
  if (venue.includes('panjab university')) return [30.7617, 76.7680]
  if (venue.includes('sector 17')) return [30.7410, 76.7828]
  if (venue.includes('sector 35')) return [30.7185, 76.7505]
  if (venue.includes('sector 42')) return [30.7198, 76.7398]

  const city = event.city === 'Tricity' ? (event.zone === 'Panchkula' ? 'Panchkula' : event.zone === 'Mohali' ? 'Mohali' : 'Chandigarh') : event.city
  const [lat, lng] = CITY_CENTRES[city] || CITY_CENTRES.Chandigarh
  // Venue records don't include street addresses or coordinates. Keep unknown venues near their city centre,
  // with small deterministic offsets so pins remain selectable instead of stacking exactly on top of one another.
  const angle = (index * 137.5 * Math.PI) / 180
  const radius = 0.003 + (index % 4) * 0.002
  return [lat + Math.sin(angle) * radius, lng + Math.cos(angle) * radius * 1.25]
}


function escapeHtml(value = '') {
  return String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char])
}

function loadLeaflet() {
  if (window.L) return Promise.resolve(window.L)
  if (window.__eventVerseLeafletPromise) return window.__eventVerseLeafletPromise

  window.__eventVerseLeafletPromise = new Promise((resolve, reject) => {
    const cssHref = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css'
    if (!document.querySelector('link[data-eventverse-leaflet]')) {
      const link = document.createElement('link')
      link.rel = 'stylesheet'
      link.href = cssHref
      link.dataset.eventverseLeaflet = 'true'
      document.head.appendChild(link)
    }

    const existing = document.querySelector('script[data-eventverse-leaflet]')
    if (existing) {
      existing.addEventListener('load', () => window.L ? resolve(window.L) : reject(new Error('Map library did not initialize.')), { once: true })
      existing.addEventListener('error', () => reject(new Error('Could not load the map library. Check your internet connection.')), { once: true })
      return
    }

    const script = document.createElement('script')
    script.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js'
    script.async = true
    script.dataset.eventverseLeaflet = 'true'
    script.onload = () => window.L ? resolve(window.L) : reject(new Error('Map library did not initialize.'))
    script.onerror = () => reject(new Error('Could not load the map library. Check your internet connection.'))
    document.head.appendChild(script)
  }).catch((error) => {
    window.__eventVerseLeafletPromise = null
    throw error
  })

  return window.__eventVerseLeafletPromise
}

// Pin colour + icon per category, so the map reads at a glance.
const CATEGORY_STYLE = {
  Music: { color: '#8b5cf6', icon: 'fa-music' },
  Comedy: { color: '#f59e0b', icon: 'fa-face-laugh-beam' },
  Sports: { color: '#10b981', icon: 'fa-futbol' },
  Food: { color: '#ef4444', icon: 'fa-utensils' },
  Technology: { color: '#3b82f6', icon: 'fa-microchip' },
  College: { color: '#ec4899', icon: 'fa-graduation-cap' },
  Workshops: { color: '#14b8a6', icon: 'fa-screwdriver-wrench' },
  Gaming: { color: '#6366f1', icon: 'fa-gamepad' },
  Cultural: { color: '#f97316', icon: 'fa-masks-theater' },
  Education: { color: '#0ea5e9', icon: 'fa-book-open' },
}
const styleFor = (category) => CATEGORY_STYLE[category] || { color: '#ed7949', icon: 'fa-ticket' }

// Free basemaps that need no API key. "Dark" is the OSM map with a CSS filter (see .ev-tiles-dark);
// "Auto" follows the site theme.
const OSM = { url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', attribution: '&copy; OpenStreetMap contributors', subdomains: 'abc' }
const BASEMAPS = {
  light: OSM,
  dark: { ...OSM, className: 'ev-tiles-dark' },
  satellite: { url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', attribution: 'Imagery &copy; Esri, Maxar, Earthstar Geographics', subdomains: 'abc' },
}

const WHEN_OPTIONS = [['any', 'Any time'], ['week', 'Next 7 days'], ['month', 'Next 30 days']]

/** Straight-line distance in km between two [lat, lng] points (haversine). */
function distanceKm([lat1, lng1], [lat2, lng2]) {
  const rad = (d) => (d * Math.PI) / 180
  const a = Math.sin(rad(lat2 - lat1) / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(rad(lng2 - lng1) / 2) ** 2
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}
const formatKm = (km) => (km < 1 ? `${Math.round(km * 1000)} m` : `${km.toFixed(km < 10 ? 1 : 0)} km`)

function popupHtml(event) {
  const { color } = styleFor(event.category)
  const price = Number(event.price) === 0 ? 'FREE' : `₹${escapeHtml(event.price)}`
  return `<div class="ev-map-popup ev-map-popup-rich">
    ${event.image ? `<img src="${escapeHtml(event.image)}" alt="" loading="lazy" />` : ''}
    <span class="ev-map-popup-kicker" style="color:${color}">${escapeHtml(String(event.category).toUpperCase())}</span>
    <strong>${escapeHtml(event.title)}</strong>
    <p><i class="fa-solid fa-location-dot"></i> ${escapeHtml(event.venue)}, ${escapeHtml(event.city)}</p>
    <p><i class="fa-regular fa-calendar"></i> ${escapeHtml(event.displayDate)} · ${escapeHtml(event.time)}</p>
    <div class="ev-map-popup-row"><span class="ev-map-popup-price">${price}</span>
    <button type="button" class="ev-map-popup-button" data-event-id="${escapeHtml(String(event.id))}">View event <span>→</span></button></div>
  </div>`
}

export default function MapPage() {
  const navigate = useNavigate()
  const { theme } = useTheme()
  const { events } = useEventFeed()
  const eventPoints = useMemo(() => events.map((event, index) => {
    const coordinates = event.lat != null && event.lng != null ? [Number(event.lat), Number(event.lng)] : venueCoordinates(event, index)
    return { ...event, kind: 'event', lat: coordinates[0], lng: coordinates[1] }
  }), [events])
  const mapElement = useRef(null)
  const frameRef = useRef(null)
  const mapInstance = useRef(null)
  const layerGroup = useRef(null)
  const tileLayer = useRef(null)
  const markers = useRef(new Map())
  const userMarker = useRef(null)
  const [showAreas, setShowAreas] = useState(true)
  const [showVenues, setShowVenues] = useState(true)
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('All')
  const [when, setWhen] = useState('any')
  const [basemap, setBasemap] = useState('auto')
  const [selected, setSelected] = useState(null)
  const [hovered, setHovered] = useState(null)
  const [userPos, setUserPos] = useState(null)
  const [locating, setLocating] = useState(false)
  const [notice, setNotice] = useState('')
  const [fullscreen, setFullscreen] = useState(false)
  const [mapStatus, setMapStatus] = useState('loading')
  const [mapError, setMapError] = useState('')
  const [retry, setRetry] = useState(0)
  const [now] = useState(() => Date.now()) // fixed for this visit, so filtering stays pure
  const selectedIdRef = useRef(null) // read when pins are rebuilt, so the highlight survives filter changes
  useEffect(() => { selectedIdRef.current = selected?.id ?? null })

  const categories = useMemo(() => {
    const counts = new Map()
    eventPoints.forEach((e) => counts.set(e.category, (counts.get(e.category) || 0) + 1))
    return [...counts.entries()].sort((a, b) => a[0].localeCompare(b[0]))
  }, [eventPoints])

  const filteredEvents = useMemo(() => {
    const needle = query.trim().toLowerCase()
    const horizon = when === 'week' ? 7 : when === 'month' ? 30 : Infinity
    const list = eventPoints.filter((event) => {
      if (needle && !`${event.title} ${event.venue} ${event.city} ${event.category}`.toLowerCase().includes(needle)) return false
      if (category !== 'All' && event.category !== category) return false
      if (horizon !== Infinity) {
        const start = getEventStart(event)?.getTime()
        if (!start || start - now > horizon * 86400000) return false
      }
      return true
    })
    if (!userPos) return list
    return list.map((e) => ({ ...e, distance: distanceKm(userPos, [e.lat, e.lng]) })).sort((a, b) => a.distance - b.distance)
  }, [query, category, when, eventPoints, userPos, now])

  // A selected event that disappeared from the list (e.g. it ended) is cleared during render.
  if (selected?.kind === 'event' && !eventPoints.some((event) => event.id === selected.id)) setSelected(null)

  const tileKey = basemap === 'auto' ? (theme === 'dark' ? 'dark' : 'light') : basemap

  useEffect(() => {
    let cancelled = false
    let resizeObserver
    loadLeaflet().then((L) => {
      if (cancelled || !mapElement.current) return
      if (!mapInstance.current) {
        mapInstance.current = L.map(mapElement.current, { scrollWheelZoom: true, zoomControl: true, zoomSnap: 0.5 }).setView([30.719, 76.779], 11)
        layerGroup.current = L.layerGroup().addTo(mapInstance.current)
      }
      setMapStatus('ready')
      setMapError('')
      const map = mapInstance.current
      const layers = layerGroup.current
      layers.clearLayers()
      markers.current.clear()
      const bounds = []

      AREAS.filter(() => showAreas).forEach((area) => {
        L.circle([area.lat, area.lng], { radius: 2600, color: '#7357ff', weight: 1, fillColor: '#7357ff', fillOpacity: 0.06, interactive: false }).addTo(layers)
        const marker = L.circleMarker([area.lat, area.lng], {
          radius: 10, color: '#ffffff', weight: 2, fillColor: '#7357ff', fillOpacity: 0.98,
        }).addTo(layers)
        marker.bindTooltip(area.name, { direction: 'top', offset: [0, -8] })
        marker.bindPopup(`<div class="ev-map-popup"><span class="ev-map-popup-kicker">TRICITY AREA</span><strong>${escapeHtml(area.name)}</strong><p>${escapeHtml(area.detail)}</p><span class="ev-map-popup-note">Explore nearby event venues on the map.</span></div>`)
        marker.on('click', () => setSelected({ ...area, coordinates: [area.lat, area.lng] }))
        markers.current.set(area.id, marker)
        bounds.push([area.lat, area.lng])
      })

      filteredEvents.filter(() => showVenues).forEach((event) => {
        const { color, icon: faIcon } = styleFor(event.category)
        const icon = L.divIcon({
          className: 'ev-map-marker-wrap',
          html: `<span class="ev-map-marker-pin" style="--pin:${color}" aria-hidden="true"><i class="fa-solid ${faIcon}"></i></span>`,
          iconSize: [34, 40],
          iconAnchor: [17, 36],
          popupAnchor: [0, -34],
        })
        const marker = L.marker([event.lat, event.lng], { icon, riseOnHover: true })
        // Leaflet makes pins keyboard-focusable; give screen readers a name for each one.
        marker.on('add', () => {
          const el = marker.getElement()
          el?.setAttribute('aria-label', `${event.title}, ${event.venue}`)
          el?.classList.toggle('is-active', selectedIdRef.current === event.id)
        })
        marker.addTo(layers)
        marker.bindTooltip(event.title, { direction: 'top', offset: [0, -34] })
        marker.bindPopup(popupHtml(event), { maxWidth: 260, minWidth: 220 })
        marker.on('click', () => setSelected({ ...event, coordinates: [event.lat, event.lng] }))
        marker.on('popupopen', (popupEvent) => {
          const button = popupEvent.popup.getElement()?.querySelector('[data-event-id]')
          button?.addEventListener('click', () => navigate(`/events/${event.id}`), { once: true })
        })
        markers.current.set(event.id, marker)
        bounds.push([event.lat, event.lng])
      })

      if (bounds.length && !selected) map.fitBounds(bounds, { padding: [40, 40], maxZoom: 13 })
      window.setTimeout(() => map.invalidateSize(), 100)
      if (window.ResizeObserver && mapElement.current) {
        resizeObserver = new ResizeObserver(() => map.invalidateSize())
        resizeObserver.observe(mapElement.current)
      }
    }).catch((error) => {
      if (!cancelled) {
        setMapStatus('error')
        setMapError(error.message || 'The interactive map could not be loaded.')
      }
    })

    return () => {
      cancelled = true
      resizeObserver?.disconnect()
    }
  // `navigate` is stable, and `selected` is read on purpose without re-fitting the map on every click.
  // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [showAreas, showVenues, filteredEvents, retry]) // map instance/layers persist between filter changes

  // Swap the basemap when the theme or the style picker changes.
  useEffect(() => {
    if (mapStatus !== 'ready' || !window.L || !mapInstance.current) return
    const { url, attribution, subdomains, className = '' } = BASEMAPS[tileKey]
    tileLayer.current?.remove()
    tileLayer.current = window.L.tileLayer(url, { maxZoom: 19, subdomains, attribution, className }).addTo(mapInstance.current)
    tileLayer.current.bringToBack()
  }, [tileKey, mapStatus])

  // Highlight the selected / hovered pin without rebuilding the layer.
  useEffect(() => {
    markers.current.forEach((marker, id) => {
      const el = marker.getElement?.()
      if (!el) return
      el.classList.toggle('is-active', selected?.id === id)
      el.classList.toggle('is-hover', hovered === id)
    })
  }, [selected, hovered, filteredEvents, showVenues])

  // Show "you are here" when the user shares their location.
  useEffect(() => {
    if (!userPos || !window.L || !mapInstance.current) return
    userMarker.current?.remove()
    userMarker.current = window.L.marker(userPos, {
      icon: window.L.divIcon({ className: 'ev-map-me-wrap', html: '<span class="ev-map-me" aria-hidden="true"></span>', iconSize: [22, 22], iconAnchor: [11, 11] }),
      keyboard: false,
    }).addTo(mapInstance.current).bindTooltip('You are here', { direction: 'top', offset: [0, -10] })
  }, [userPos, mapStatus])

  useEffect(() => {
    const onChange = () => {
      setFullscreen(document.fullscreenElement === frameRef.current)
      window.setTimeout(() => mapInstance.current?.invalidateSize(), 150)
    }
    document.addEventListener('fullscreenchange', onChange)
    return () => document.removeEventListener('fullscreenchange', onChange)
  }, [])

  useEffect(() => {
    if (!notice) return undefined
    const t = window.setTimeout(() => setNotice(''), 4000)
    return () => window.clearTimeout(t)
  }, [notice])

  useEffect(() => () => {
    if (mapInstance.current) {
      mapInstance.current.remove()
      mapInstance.current = null
      layerGroup.current = null
      tileLayer.current = null
    }
  }, [])

  const focusPoint = (point) => {
    setSelected({ ...point, coordinates: [point.lat, point.lng] })
    const map = mapInstance.current
    if (!map) return
    map.flyTo([point.lat, point.lng], 15, { duration: 0.8 })
    map.once('moveend', () => markers.current.get(point.id)?.openPopup())
  }

  const fitAll = () => {
    const points = [...markers.current.values()].map((m) => m.getLatLng())
    if (userPos) points.push(userPos)
    if (points.length && mapInstance.current) mapInstance.current.flyToBounds(points, { padding: [40, 40], maxZoom: 13, duration: 0.8 })
  }

  const locateMe = () => {
    if (!navigator.geolocation) return setNotice('Location is not available in this browser.')
    setLocating(true)
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setLocating(false)
        const pos = [coords.latitude, coords.longitude]
        setUserPos(pos)
        mapInstance.current?.flyTo(pos, 12, { duration: 0.8 })
        setNotice('Showing events nearest to you first.')
      },
      () => {
        setLocating(false)
        setNotice('Location permission was denied. Allow it in the address bar to sort by distance.')
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 },
    )
  }

  const toggleFullscreen = () => {
    if (document.fullscreenElement) document.exitFullscreen?.()
    else frameRef.current?.requestFullscreen?.().catch(() => setNotice('Full screen is not available here.'))
  }

  const resetFilters = () => { setQuery(''); setCategory('All'); setWhen('any') }
  const filtersActive = query || category !== 'All' || when !== 'any'

  return (
    <section className="page active ev-map-page">
      <header className="ev-map-header">
        <div>
          <span className="section-eyebrow">EXPLORE THE TRICITY</span>
          <h1>Find your next <span>experience.</span></h1>
          <p>Explore Chandigarh, Panchkula and Mohali, then tap a pin to discover event venues.</p>
        </div>
        <div className="ev-map-summary"><strong>{filteredEvents.length}</strong><span>{filtersActive ? 'events match' : 'events mapped'}</span><i className="fa-solid fa-location-dot" /></div>
      </header>

      <div className="ev-map-toolbar">
        <label className="ev-map-search"><i className="fa-solid fa-magnifying-glass" /><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search events, venues or areas…" aria-label="Search map events" /><kbd>⌕</kbd></label>
        <label className="ev-map-when">
          <i className="fa-regular fa-clock" aria-hidden="true" />
          <select value={when} onChange={(e) => setWhen(e.target.value)} aria-label="When">
            {WHEN_OPTIONS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        <div className="ev-map-filters" aria-label="Map layers">
          <label><input type="checkbox" checked={showAreas} onChange={(e) => setShowAreas(e.target.checked)} /><span className="ev-map-filter-dot area-dot" /> City areas</label>
          <label><input type="checkbox" checked={showVenues} onChange={(e) => setShowVenues(e.target.checked)} /><span className="ev-map-filter-dot venue-dot" /> Event venues</label>
        </div>
      </div>

      <div className="ev-map-chips" role="group" aria-label="Filter by category">
        <button type="button" className={`ev-map-chip ${category === 'All' ? 'is-on' : ''}`} aria-pressed={category === 'All'} onClick={() => setCategory('All')}>
          <i className="fa-solid fa-layer-group" aria-hidden="true" /> All <span>{eventPoints.length}</span>
        </button>
        {categories.map(([name, count]) => {
          const { color, icon } = styleFor(name)
          return (
            <button type="button" key={name} style={{ '--chip': color }} className={`ev-map-chip ${category === name ? 'is-on' : ''}`} aria-pressed={category === name} onClick={() => setCategory(category === name ? 'All' : name)}>
              <i className={`fa-solid ${icon}`} aria-hidden="true" /> {name} <span>{count}</span>
            </button>
          )
        })}
      </div>

      <div className="ev-map-layout">
        <div className={`ev-map-frame ${fullscreen ? 'is-fullscreen' : ''}`} ref={frameRef}>
          <div ref={mapElement} className="ev-leaflet-map" aria-label="Interactive map of Chandigarh, Panchkula, Mohali and event venues" />
          {mapStatus === 'ready' && (
            <>
              <div className="ev-map-controls">
                <button type="button" onClick={fitAll} aria-label="Show all pins" title="Show all pins"><i className="fa-solid fa-expand" /></button>
                <button type="button" onClick={locateMe} aria-label="Find events near me" title="Near me" className={userPos ? 'is-on' : ''} disabled={locating}>
                  <i className={`fa-solid ${locating ? 'fa-spinner fa-spin' : 'fa-location-crosshairs'}`} />
                </button>
                <button type="button" onClick={toggleFullscreen} aria-label={fullscreen ? 'Exit full screen' : 'Full screen map'} title="Full screen"><i className={`fa-solid ${fullscreen ? 'fa-compress' : 'fa-up-right-and-down-left-from-center'}`} /></button>
              </div>
              <div className="ev-map-style" role="group" aria-label="Map style">
                {[['auto', 'Auto'], ['light', 'Light'], ['dark', 'Dark'], ['satellite', 'Satellite']].map(([key, label]) => (
                  <button type="button" key={key} aria-pressed={basemap === key} className={basemap === key ? 'is-on' : ''} onClick={() => setBasemap(key)}>{label}</button>
                ))}
              </div>
              {notice && <div className="ev-map-notice" role="status">{notice}</div>}
            </>
          )}
          {mapStatus === 'loading' && <div className="ev-map-overlay"><span className="ev-map-loader" /><strong>Preparing your map…</strong><span>Loading the interactive Tricity map</span></div>}
          {mapStatus === 'error' && <div className="ev-map-overlay ev-map-error"><span>🗺️</span><strong>Map could not load</strong><span>{mapError}</span><button type="button" onClick={() => { setMapStatus('loading'); setRetry((value) => value + 1) }}>Try again</button><small>Check your internet connection; map tiles and the map library load online.</small></div>}
        </div>

        <aside className="ev-map-sidebar">
          <div className="ev-map-sidebar-head"><div><span className="section-eyebrow">{userPos ? 'NEAREST FIRST' : 'MAP DIRECTORY'}</span><h2>{filtersActive ? 'Search results' : 'Around the Tricity'}</h2></div><span className="ev-map-result-count">{(showVenues ? filteredEvents.length : 0) + (showAreas ? AREAS.length : 0)}</span></div>
          {showAreas && <div className="ev-map-area-list">
            {AREAS.filter((area) => !query || area.name.toLowerCase().includes(query.toLowerCase())).map((area) => <button type="button" className={`ev-map-list-item ev-map-area-item ${selected?.id === area.id ? 'is-active' : ''}`} key={area.id} onClick={() => focusPoint(area)}><span className="ev-map-area-symbol"><i className="fa-solid fa-city" /></span><span className="ev-map-list-copy"><strong>{area.name}</strong><small>{area.detail}</small></span><i className="fa-solid fa-arrow-up-right-from-square ev-map-list-arrow" /></button>)}
          </div>}
          {showVenues && <div className="ev-map-venue-list">
            {filteredEvents.length === 0
              ? <div className="ev-map-no-results">No upcoming events match these filters.{filtersActive && <button type="button" className="ev-map-reset" onClick={resetFilters}>Clear filters</button>}</div>
              : filteredEvents.map((event) => {
                const { color, icon } = styleFor(event.category)
                return (
                  <button type="button" className={`ev-map-list-item ${selected?.id === event.id ? 'is-active' : ''}`} key={event.id} onClick={() => focusPoint(event)} onMouseEnter={() => setHovered(event.id)} onMouseLeave={() => setHovered(null)} onFocus={() => setHovered(event.id)} onBlur={() => setHovered(null)}>
                    <span className="ev-map-venue-symbol" style={{ background: color }}><i className={`fa-solid ${icon}`} /></span>
                    <span className="ev-map-list-copy"><strong>{event.title}</strong><small><i className="fa-solid fa-location-dot" /> {event.venue} · {event.city}</small><small><i className="fa-regular fa-calendar" /> {event.displayDate}{event.distance != null && <b className="ev-map-distance"> · {formatKm(event.distance)} away</b>}</small></span>
                    <i className="fa-solid fa-chevron-right ev-map-list-arrow" />
                  </button>
                )
              })}
          </div>}
          {!showAreas && !showVenues && <div className="ev-map-no-results">Turn on a map layer to explore locations.</div>}
          <p className="ev-map-data-note"><i className="fa-solid fa-circle-info" /> Some event records contain only a venue name and city, not an exact street address. Those pins are approximate city/area locations.</p>
        </aside>
      </div>

      {selected && (
        <section className="ev-map-selected-card" aria-live="polite">
          {selected.kind === 'event' && selected.image
            ? <img className="ev-map-selected-thumb" src={selected.image} alt="" />
            : <div className="ev-map-selected-icon"><i className={`fa-solid ${selected.kind === 'area' ? 'fa-city' : 'fa-ticket'}`} /></div>}
          <div className="ev-map-selected-copy">
            <span>{selected.kind === 'area' ? 'TRICITY AREA' : `${selected.category} · EVENT VENUE`}</span>
            <h2>{selected.name || selected.title}</h2>
            <p><i className="fa-solid fa-location-dot" /> {selected.kind === 'area' ? selected.detail : `${selected.venue}, ${selected.city}`}{userPos && ` · ${formatKm(distanceKm(userPos, selected.coordinates))} away`}</p>
            {selected.kind === 'event' && <p><i className="fa-regular fa-calendar" /> {selected.displayDate} · {selected.time} · {Number(selected.price) === 0 ? 'FREE' : `₹${selected.price}`}</p>}
          </div>
          <a className="secondary-btn ev-map-directions" href={`https://www.google.com/maps/dir/?api=1&destination=${selected.coordinates[0]},${selected.coordinates[1]}`} target="_blank" rel="noreferrer"><i className="fa-solid fa-diamond-turn-right" /> Directions</a>
          {selected.kind === 'event' && <button type="button" className="primary-btn" onClick={() => navigate(`/events/${selected.id}`)}>View event <i className="fa-solid fa-arrow-right" /></button>}
          <button type="button" className="ev-map-clear-selection" onClick={() => setSelected(null)} aria-label="Clear selected map location"><i className="fa-solid fa-xmark" /></button>
        </section>
      )}
    </section>
  )
}
