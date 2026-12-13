import QRCode from './QRCode'
import { ticketPayload } from '../utils/ticketCode'

// Digital pass. The QR encodes the pass ID, event, seats and a signature; /checkin verifies all of them.
export default function Ticket({ booking, checkedInAt }) {
  return (
    <div className="ticket" id="ticket">
      <div className="ticket-top">
        <div className="ticket-brand">
          <i className="fa-solid fa-ticket"></i> EventVerse
        </div>
        <div className="ticket-type">DIGITAL EVENT PASS</div>
      </div>

      <div className="ticket-main">
        <h2>{booking.eventTitle}</h2>
        <div className="ticket-details">
          <div>
            <span>Date</span>
            <strong>{booking.date}</strong>
          </div>
          <div>
            <span>Time</span>
            <strong>{booking.time}</strong>
          </div>
          <div>
            <span>Venue</span>
            <strong>{booking.venue}</strong>
          </div>
          <div>
            <span>Seats</span>
            <strong>{booking.seats.join(', ')}</strong>
          </div>
        </div>
      </div>

      <div className="ticket-divider"></div>

      <div className="ticket-bottom">
        <div>
          <div className="ticket-details">
            <div>
              <span>Guest</span>
              <strong>{booking.attendee}</strong>
            </div>
            <div>
              <span>Pass ID</span>
              <strong>{booking.id}</strong>
            </div>
            {checkedInAt && (
              <div className="ev-checked-in">
                <span>Status</span>
                <strong>✔ Checked in</strong>
              </div>
            )}
          </div>
        </div>
        <div className="qr">
          <QRCode value={ticketPayload(booking)} size={100} label={`Ticket QR code for pass ${booking.id}`} />
        </div>
      </div>
    </div>
  )
}
