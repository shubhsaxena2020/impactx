// Traces the SevaSetu icon (colour-segmented) into vector paths -> data/logo-paths.json
import fs from 'node:fs'
import { PNG } from 'pngjs'
import potrace from 'potrace'

const SRC = process.argv[2] ?? 'C:/Users/shubh/Projects/impactx-submission/logo/final/final_icon_light.png'
const png = PNG.sync.read(fs.readFileSync(SRC))
const { width: W, height: H, data } = png
const pal = {
  bg: [255, 255, 255],
  blue: [26, 52, 226],
  purple: [149, 63, 200],
  sky: [72, 168, 241],
  navy: [18, 36, 114],
}
const labels = new Uint8Array(W * H)
const names = Object.keys(pal)
for (let i = 0; i < W * H; i++) {
  const a = data[i * 4 + 3] / 255
  const px = [0, 1, 2].map((c) => data[i * 4 + c] * a + 255 * (1 - a))
  let best = 0
  let bd = 1e9
  names.forEach((n, k) => {
    const d = (px[0] - pal[n][0]) ** 2 + (px[1] - pal[n][1]) ** 2 + (px[2] - pal[n][2]) ** 2
    if (d < bd) {
      bd = d
      best = k
    }
  })
  labels[i] = best
}
const masks = {
  handL: (x, y, l) => (l === 1 || l === 2) && x < W / 2,
  handR: (x, y, l) => (l === 1 || l === 2) && x >= W / 2,
  deck: (x, y, l) => l === 3 && y > 520,
  spark: (x, y, l) => l === 3 && y <= 520 && x > 540 && x < 610,
  bridge: (x, y, l) => l === 4,
}
// hand colours: blue hand left, purple right -> keep both blue/purple labels by side
function maskPng(fn) {
  const out = new PNG({ width: W, height: H })
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const on = fn(x, y, labels[y * W + x])
      const o = (y * W + x) * 4
      const v = on ? 0 : 255
      out.data[o] = out.data[o + 1] = out.data[o + 2] = v
      out.data[o + 3] = 255
    }
  return PNG.sync.write(out)
}
const result = { width: W, height: H, parts: {} }
for (const [name, fn] of Object.entries(masks)) {
  const svg = await new Promise((res, rej) =>
    potrace.trace(maskPng(fn), { turdSize: 60, optTolerance: 0.4, alphaMax: 1.1, blackOnWhite: true }, (e, s) => (e ? rej(e) : res(s))),
  )
  const d = [...svg.matchAll(/ d="([^"]+)"/g)].map((m) => m[1]).join(' ')
  result.parts[name] = d
  console.log(name, d.length)
}
fs.writeFileSync(new URL('./data/logo-paths.json', import.meta.url), JSON.stringify(result))
