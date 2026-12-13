import { memo, useMemo } from 'react'
import qrcode from 'qrcode-generator'

/** Real, scannable QR code drawn as one SVG path (crisp at any size, prints well). */
function QRCode({ value, size = 120, label }) {
  const { path, count } = useMemo(() => {
    const qr = qrcode(0, 'M')
    qr.addData(value)
    qr.make()
    const n = qr.getModuleCount()
    let d = ''
    for (let row = 0; row < n; row += 1) {
      for (let col = 0; col < n; col += 1) {
        if (qr.isDark(row, col)) d += `M${col + 4},${row + 4}h1v1h-1z`
      }
    }
    return { path: d, count: n + 8 } // 4-module quiet zone on every side
  }, [value])

  return (
    <svg className="ev-qr" width={size} height={size} viewBox={`0 0 ${count} ${count}`} role="img" aria-label={label ?? `QR code for ${value}`} shapeRendering="crispEdges">
      <rect width={count} height={count} fill="#fff" />
      <path d={path} fill="#111" />
    </svg>
  )
}

export default memo(QRCode)
