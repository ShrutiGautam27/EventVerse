import { memo } from 'react'
import { useNavigate } from 'react-router-dom'
import { useStore } from '../context/StoreContext'
import { priceLabel } from '../utils/format'
import WeatherBadge from './WeatherBadge'

// memo: typing in Discover's search re-renders the page, but cards whose event did not change are skipped.
// Cards are ~380px wide, so ask Unsplash for a 640px image instead of the 1000px original.
const cardImage = (url = '') => (url.includes('images.unsplash.com') ? url.replace(/([?&])w=\d+/, '$1w=640') : url)

// priority: the first row of cards is the page's largest paint, so load it eagerly.
function EventCard({ event, priority = false }) {
  const navigate = useNavigate()
  const { wishlist, toggleWishlist } = useStore()
  const isSaved = wishlist.includes(event.id)

  return (
    <article className="event-card">
      <div className="event-card-image">
        <img
          src={cardImage(event.image)}
          alt={event.title}
          loading={priority ? 'eager' : 'lazy'}
          fetchPriority={priority ? 'high' : undefined}
          decoding="async"
        />
        <span className="event-card-category">{event.category}</span>
        <button
          className={`wishlist-btn ${isSaved ? 'active' : ''}`}
          onClick={() => toggleWishlist(event.id)}
          aria-label="Save event"
          aria-pressed={isSaved}
        >
          <i className={`${isSaved ? 'fa-solid' : 'fa-regular'} fa-heart`}></i>
        </button>
      </div>

      <div className="event-card-content">
        <span className="event-date">{event.displayDate}</span>
        <h3>{event.title}</h3>
        <p className="event-description">{event.description}</p>

        <div className="event-meta">
          <span>
            <i className="fa-solid fa-location-dot"></i> {event.venue}
          </span>
          <span>
            <i className="fa-regular fa-clock"></i> {event.time}
          </span>
          <WeatherBadge event={event} />
          <span>
            <i className="fa-solid fa-star" aria-hidden="true"></i> {event.rating != null ? `${event.rating} rating` : 'New event'}
          </span>
        </div>

        <div className="event-card-footer">
          <span className="event-price">
            {priceLabel(event.price)}
            {event.price > 0 && <small> onwards</small>}
          </span>
          <button className="view-event-btn" onClick={() => navigate(`/events/${event.id}`)}>
            Explore <i className="fa-solid fa-arrow-right"></i>
          </button>
        </div>
      </div>
    </article>
  )
}

export default memo(EventCard)
