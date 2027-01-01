// Small repeating material cells for the software rasterizer.
// Mirrors the procedural WebGL window shader. Balconies and trim are meshes.
const cells = new Map()
export function facade(kind, seed) {
  const type = kind * 5 + (Math.floor(seed * 53) % 5)
  if (cells.has(type)) return cells.get(type)
  const c = document.createElement('canvas'),
    w = 256,
    h = 256
  c.width = w
  c.height = h
  const a = c.getContext('2d')
  const fill = (color, x, y, u, v) => {
    a.fillStyle = color
    a.fillRect(x, y, u, v)
  }
  const glass = kind === 3,
    shop = kind === 4,
    band = kind === 2
  const frame = glass ? '#b2cede' : '#ffeed9'
  fill('#fffefa', 0, 0, w, h)
  for (let i = 0; i < 64; i++) {
    const x = (i * 31) % 253,
      y = (i * 719) % 256
    fill('#3619080a', x, y, (i % 4) + 1, (i % 21) + 1)
  }
  fill('#c2bcb6', 0, 0, 256, 6)
  for (let j = 0; j < 2; j++)
    for (let i = 0; i < 2; i++) {
      const a = i * 128,
        b = j * 128,
        x = a + (glass ? 2 : shop ? 4 : band ? 0 : 20),
        y = b + (glass ? 4 : shop ? 12 : 26)
      const width = 128 - (x - a) * 2,
        height = glass ? 118 : shop ? 112 : 72
      fill('#554e4b', x - 2, y - 2, width + 4, height + 5)
      fill(frame, x, y, width, height)
      const k = (i * 2 + j + type) % 5
      fill(['#224664', '#456279', '#273748', '#304356', '#638697'][k], x + 4, y + 3, width - 8, height - 6)
      fill('#121a2996', x + 4, y + 3, width - 8, 11)
      fill('#91c4da43', x + 4, y + height * 0.4, width - 8, 5)
      fill(frame, x + width * 0.5, y, 2, height)
      fill('#e4dfcf87', x, y + height * 0.68, width, 1.6)
      if (!glass && !shop) {
        fill('#44332c70', x - 6, y + height + 5, width + 11, 6)
        fill('#ede8dd', x - 6, y + height, width + 12, 5)
        if (k === 0) {
          fill('#dfd9d5', x + 44, y + 49, 35, 23)
          fill('#524942', x + 49, y + 53, 17, 14)
        }
      }
      if (shop) for (let j = 0; j < 10; j++) fill('#110e1680', x, y + 10 * j, width, 2)
    }
  const mat = { w, h, data: a.getImageData(0, 0, w, h).data }
  cells.set(type, mat)
  return mat
}
export function asphaltSurface() {
  if (cells.has(0)) return cells.get(0)
  const w = 512,
    data = new Uint8ClampedArray(w * w * 4)
  let seed = 1931
  const rnd = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  for (let y = 0; y < w; y++)
    for (let x = 0; x < w; x++) {
      const row = (y * w + x) * 4
      const t = (x / w) * Math.PI * 8
      const v = 198 + 52 * rnd() + Math.sin(t * 2) * 6 + 2 * Math.cos(y * 0.0613) + 3 * Math.sin(y * 0.0246 + t)
      data[row] = v
      data[row + 1] = v
      data[row + 2] = v
      data[row + 3] = 255
    }
  const tex = { w, h: w, data }
  cells.set(0, tex)
  return tex
}
