import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useEventFeed } from '../services/eventFeed'
import EventCard from '../components/EventCard'
import Pagination from '../components/Pagination'
import useDebounce from '../hooks/useDebounce'
import usePagination from '../hooks/usePagination'

const CATEGORIES = ['Music', 'Comedy', 'Sports', 'Food', 'Technology', 'College', 'Workshops', 'Gaming', 'Cultural', 'Education']
const ZONES = ['Tricity', 'Panchkula', 'Mohali', 'Chandigarh']
const PAGE_SIZE = 9
const PRICE_LIMITS = { free: 0, 500: 500, 1000: 1000 }

const SORTERS = {
  date: (a, b) => new Date(a.date) - new Date(b.date),
  rating: (a, b) => (b.rating ?? 0) - (a.rating ?? 0),
  price: (a, b) => (a.price ?? 0) - (b.price ?? 0),
  'price-desc': (a, b) => (b.price ?? 0) - (a.price ?? 0),
  title: (a, b) => a.title.localeCompare(b.title),
}

export default function Discover() {
  // Home category cards / About location pills pre-set a filter via the URL (?category= / ?zone=)
  const [params] = useSearchParams()
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState(CATEGORIES.includes(params.get('category')) ? params.get('category') : 'All')
  const [zone, setZone] = useState(ZONES.includes(params.get('zone')) ? params.get('zone') : 'All')
  const [sort, setSort] = useState('date')
  const [price, setPrice] = useState('all')
  const { events } = useEventFeed()
  const debouncedSearch = useDebounce(search, 300)
  const searchRef = useRef(null)
  const gridRef = useRef(null)

  // Re-apply presets if the URL changes while this page is already open (adjusted during render, no extra effect)
  const paramsKey = params.toString()
  const [appliedParams, setAppliedParams] = useState(paramsKey)
  if (appliedParams !== paramsKey) {
    const c = params.get('category')
    const z = params.get('zone')
    setAppliedParams(paramsKey)
    setCategory(CATEGORIES.includes(c) ? c : 'All')
    setZone(ZONES.includes(z) ? z : 'All')
  }

  // Press "/" anywhere on the page to jump to the search box
  useEffect(() => {
    const onKey = (e) => {
      const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName)
      if (e.key === '/' && !typing) {
        e.preventDefault()
        searchRef.current?.focus()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])

  const filtered = useMemo(() => {
    const q = debouncedSearch.toLowerCase().trim()
    const list = events.filter((e) => {
      const matchesSearch =
        e.title.toLowerCase().includes(q) || e.category.toLowerCase().includes(q) || String(e.venue).toLowerCase().includes(q)
      const matchesPrice = price === 'all' || (e.price ?? 0) <= PRICE_LIMITS[price]
      return matchesSearch && matchesPrice && (category === 'All' || e.category === category) && (zone === 'All' || e.zone === zone)
    })
    return list.sort(SORTERS[sort] ?? SORTERS.date)
  }, [events, debouncedSearch, category, zone, sort, price])

  const { page, totalPages, pageItems, setPage } = usePagination(filtered, PAGE_SIZE)
  const goToPage = useCallback((p) => {
    setPage(p)
    gridRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'start' })
  }, [setPage])

  const hasFilters = search !== '' || category !== 'All' || zone !== 'All' || price !== 'all'
  const clearFilters = () => {
    setSearch('')
    setCategory('All')
    setZone('All')
    setPrice('all')
    searchRef.current?.focus()
  }
  const first = (page - 1) * PAGE_SIZE + 1
  const last = Math.min(page * PAGE_SIZE, filtered.length)

  return (
    <section id="eventsPage" className="page active">
      <div className="page-header">
        <div>
          <span className="eyebrow">DISCOVER</span>
          <h1>Find your next experience</h1>
          <p>Explore events happening across the district.</p>
        </div>
        <div className="results-count" id="resultsCount" aria-live="polite">
          {filtered.length} {filtered.length === 1 ? 'event' : 'events'}
        </div>
      </div>

      <div className="filters">
        <div className="search-box">
          <i className="fa-solid fa-magnifying-glass"></i>
          <input
            ref={searchRef}
            type="search"
            id="searchInput"
            aria-label="Search events"
            placeholder="Search events, artists, venues..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {search === '' && <kbd className="ev-search-hint" aria-hidden="true">/</kbd>}
        </div>

        <select id="categoryFilter" value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Category">
          <option value="All">All Categories</option>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <select id="zoneFilter" value={zone} onChange={(e) => setZone(e.target.value)} aria-label="Location">
          <option value="All">All Locations</option>
          {ZONES.map((z) => (
            <option key={z} value={z}>
              {z}
            </option>
          ))}
        </select>

        <select id="priceFilter" value={price} onChange={(e) => setPrice(e.target.value)} aria-label="Price">
          <option value="all">Any price</option>
          <option value="free">Free only</option>
          <option value="500">Up to ₹500</option>
          <option value="1000">Up to ₹1000</option>
        </select>

        <select id="sortFilter" value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort">
          <option value="date">Upcoming</option>
          <option value="rating">Top Rated</option>
          <option value="price">Price: Low to High</option>
          <option value="price-desc">Price: High to Low</option>
          <option value="title">Title A–Z</option>
        </select>
      </div>

      <h2 className="ev-sr-only">Event results</h2>
      <div className="events-grid" id="allEvents" ref={gridRef}>
        {filtered.length === 0 ? (
          <div className="empty-state">
            <i className="fa-solid fa-magnifying-glass" style={{ fontSize: '2rem', color: 'var(--primary)', marginBottom: '15px' }}></i>
            <h3>No events found</h3>
            <p>Try changing your search or filters, or check back when new events are announced.</p>
            {hasFilters && (
              <button type="button" className="secondary-btn ev-clear-filters" onClick={clearFilters}>
                Clear filters
              </button>
            )}
          </div>
        ) : (
          pageItems.map((event, i) => <EventCard key={event.id} event={event} priority={page === 1 && i < 3} />)
        )}
      </div>

      {totalPages > 1 && (
        <p className="ev-results-range">
          Showing {first}–{last} of {filtered.length}
        </p>
      )}
      <Pagination page={page} totalPages={totalPages} onChange={goToPage} />
    </section>
  )
}
