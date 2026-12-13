import { useEffect, useRef, useState } from 'react'
import { useStore } from '../context/StoreContext'
import FormField from '../components/FormField'
import { verifyTicket } from '../utils/ticketCode'

// Any browser with a camera API can scan: Chrome on Android/Mac has a built-in BarcodeDetector,
// everywhere else (Chrome/Edge on Windows, Firefox, Safari) we decode frames with jsQR instead.
const canScan = () => typeof navigator !== 'undefined' && Boolean(navigator.mediaDevices?.getUserMedia)

/** Returns an async detect(video) -> string | null, using the fastest decoder this browser has. */
async function createDetector() {
  if ('BarcodeDetector' in window) {
    try {
      const formats = await window.BarcodeDetector.getSupportedFormats?.()
      if (!formats || formats.includes('qr_code')) {
        const native = new window.BarcodeDetector({ formats: ['qr_code'] })
        return async (video) => (await native.detect(video))[0]?.rawValue || null
      }
    } catch { /* fall through to jsQR */ }
  }
  const { default: jsQR } = await import('jsqr') // ~48 KB gzip, loaded only when the camera starts
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  return async (video) => {
    const w = video.videoWidth
    const h = video.videoHeight
    if (!w || !h) return null
    const scale = Math.min(1, 640 / w) // smaller frames decode faster
    canvas.width = Math.round(w * scale)
    canvas.height = Math.round(h * scale)
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
    const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height)
    return jsQR(data, canvas.width, canvas.height, { inversionAttempts: 'dontInvert' })?.data || null
  }
}

/** Venue check-in: scan the pass QR with the camera (where the browser supports it) or type the pass ID. */
export default function CheckIn() {
  const { bookings, checkIns, checkIn, refresh } = useStore()
  // Cloud mode: get passes booked since the page was opened.
  useEffect(() => { refresh?.() }, [refresh])
  const [code, setCode] = useState('')
  const [gate, setGate] = useState('') // '' = any event, otherwise only passes for this event get in
  const [result, setResult] = useState(null)
  const [scanning, setScanning] = useState(false)
  const [cameraError, setCameraError] = useState('')
  const videoRef = useRef(null)
  const inputRef = useRef(null)

  // Verify a code; a valid pass is checked in straight away (a second scan then shows "already").
  const handleCode = (raw) => {
    const outcome = verifyTicket(raw, bookings, checkIns, gate || null)
    if (outcome.status === 'valid') checkIn(outcome.booking.id)
    setResult(outcome)
  }
  const handleCodeRef = useRef(handleCode)
  useEffect(() => { handleCodeRef.current = handleCode })

  useEffect(() => {
    if (!scanning) return undefined
    let stream
    let timer
    let stopped = false
    const start = async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } })
        if (stopped) return
        const video = videoRef.current
        video.srcObject = stream
        await video.play()
        const detect = await createDetector()
        const tick = async () => {
          if (stopped) return
          try {
            const value = await detect(video)
            if (value) {
              handleCodeRef.current(value)
              setScanning(false)
              return
            }
          } catch { /* frame not ready yet */ }
          timer = setTimeout(tick, 250)
        }
        tick()
      } catch (error) {
        setCameraError(error?.name === 'NotFoundError'
          ? 'No camera was found on this device. Type the pass ID instead.'
          : 'Camera could not be opened. Allow camera access in the address bar, or type the pass ID instead.')
        setScanning(false)
      }
    }
    start()
    return () => {
      stopped = true
      clearTimeout(timer)
      stream?.getTracks().forEach((track) => track.stop())
    }
  }, [scanning])

  const submit = (e) => {
    e.preventDefault()
    handleCode(code)
    setCode('')
    inputRef.current?.focus()
  }

  // Events that have at least one pass, for the "Checking in for" picker.
  const gateEvents = [...new Map(bookings.map((b) => [String(b.eventId), b.eventTitle])).entries()]
  const atGate = gate ? bookings.filter((b) => String(b.eventId) === gate) : bookings
  const total = atGate.length
  const checkedIn = atGate.filter((b) => checkIns[b.id]).length

  return (
    <section id="checkinPage" className="page active">
      <div className="page-header">
        <div>
          <span className="eyebrow">VENUE ENTRY</span>
          <h1>Check-in</h1>
          <p>Scan a pass QR code or type the pass ID to let a guest in.</p>
        </div>
        <div className="results-count" aria-live="polite">
          {checkedIn}/{total} checked in
        </div>
      </div>

      <div className="ev-checkin-gate">
        <label htmlFor="checkinGate"><i className="fa-solid fa-door-open" aria-hidden="true"></i> Checking in for</label>
        <select id="checkinGate" value={gate} onChange={(e) => { setGate(e.target.value); setResult(null) }}>
          <option value="">Any event</option>
          {gateEvents.map(([id, title]) => <option key={id} value={id}>{title}</option>)}
        </select>
      </div>

      <div className="ev-checkin-grid">
        <div className="ev-checkin-card">
          <h2>Scan QR</h2>
          {canScan() ? (
            <>
              <div className={`ev-scanner ${scanning ? 'on' : ''}`}>
                <video ref={videoRef} muted playsInline aria-label="Camera preview" />
                {!scanning && <p>Camera is off</p>}
                {scanning && <span className="ev-scan-frame" aria-hidden="true" />}
              </div>
              <button type="button" className="primary-btn" onClick={() => { setCameraError(''); setScanning((s) => !s) }}>
                <i className="fa-solid fa-camera" aria-hidden="true"></i> {scanning ? 'Stop camera' : 'Start camera'}
              </button>
            </>
          ) : (
            <p className="ev-muted">This browser can't open a camera. Use the pass ID instead.</p>
          )}
          {cameraError && <p className="ev-error" role="alert">{cameraError}</p>}
        </div>

        <form className="ev-checkin-card" onSubmit={submit}>
          <h2>Enter pass ID</h2>
          <FormField
            ref={inputRef}
            className="form-group"
            id="checkinCode"
            label="Pass ID"
            placeholder="EV-XXXX-XXXX-X"
            autoComplete="off"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            hint="Printed on the pass, under the guest name. Dashes and capitals are optional."
          />
          <button type="submit" className="primary-btn">Check in</button>
        </form>
      </div>

      {result && result.status !== 'empty' && (
        <div className={`ev-checkin-result ${result.status}`} role="status" aria-live="polite">
          {result.status === 'valid' && (
            <>
              <strong>✅ Valid pass: welcome!</strong>
              <p>{result.booking.attendee} · {result.booking.eventTitle} · Seats {result.booking.seats.join(', ')}</p>
            </>
          )}
          {result.status === 'already' && (
            <>
              <strong>⚠️ Already checked in</strong>
              <p>
                {result.booking.attendee} entered at{' '}
                {new Date(result.at).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}. Do not let this pass in again.
              </p>
            </>
          )}
          {result.status === 'invalid' && (
            <>
              <strong>❌ Not a valid pass ID</strong>
              <p>{result.id} fails the pass ID check. It was probably mistyped (or made up). Check each character again.</p>
            </>
          )}
          {result.status === 'tampered' && (
            <>
              <strong>⛔ QR code does not match the booking</strong>
              <p>Pass {result.booking.id} exists, but the event or seats in this QR were changed. Do not let it in.</p>
            </>
          )}
          {result.status === 'wrong-event' && (
            <>
              <strong>🚫 Pass is for a different event</strong>
              <p>{result.booking.attendee} has a pass for {result.booking.eventTitle}, not this gate.</p>
            </>
          )}
          {result.status === 'not-found' && (
            <>
              <strong>❌ Pass not found</strong>
              <p>No booking with ID {result.id} on this device.</p>
            </>
          )}
        </div>
      )}
    </section>
  )
}
