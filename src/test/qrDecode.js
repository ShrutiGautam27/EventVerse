import jsQR from 'jsqr'

// Turns the ticket's SVG QR (one path of 1x1 squares) into pixels and decodes it like a phone camera would.
export function decodeQrSvg(svg, scale = 4) {
  const size = Number(svg.getAttribute('viewBox').split(' ')[2])
  const dark = new Set()
  const path = svg.querySelector('path').getAttribute('d')
  for (const [, x, y] of path.matchAll(/M(\d+),(\d+)/g)) dark.add(`${x},${y}`)
  const px = size * scale
  const data = new Uint8ClampedArray(px * px * 4)
  for (let y = 0; y < px; y += 1) {
    for (let x = 0; x < px; x += 1) {
      const v = dark.has(`${Math.floor(x / scale)},${Math.floor(y / scale)}`) ? 0 : 255
      const i = (y * px + x) * 4
      data[i] = data[i + 1] = data[i + 2] = v
      data[i + 3] = 255
    }
  }
  return jsQR(data, px, px)?.data ?? null
}
