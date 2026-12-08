// Prepares UP district geometry -> data/up-districts.json (projected, simplified, model units)
import fs from 'node:fs'
import simplify from 'simplify-js'
const SRC = 'https://raw.githubusercontent.com/udit-001/india-maps-data/main/geojson/states/uttar-pradesh.geojson'
const cache = new URL('./data/up-raw.geojson', import.meta.url)
let raw
if (fs.existsSync(cache)) raw = JSON.parse(fs.readFileSync(cache, 'utf8'))
else {
  raw = await (await fetch(SRC)).json()
  fs.writeFileSync(cache, JSON.stringify(raw))
}
const lon0 = 80.9, lat0 = 26.9, K = 1.28
const cl = Math.cos((lat0 * Math.PI) / 180)
const proj = ([lon, lat]) => ({ x: +((lon - lon0) * cl * K).toFixed(4), y: +((lat - lat0) * K).toFixed(4) })
const districts = raw.features.map((f) => {
  const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates
  const rings = polys.map((p) =>
    p.map((ring) => {
      let pts = simplify(ring.map(proj), 0.014, true).map((p) => [p.x, p.y])
      if (pts.length > 1 && pts[0][0] === pts.at(-1)[0] && pts[0][1] === pts.at(-1)[1]) pts.pop()
      return pts
    }).filter((r, i) => r.length >= 3 || i > 0 && false),
  ).filter((p) => p.length && p[0].length >= 3).map((p) => p.filter((r) => r.length >= 3))
  return { name: f.properties.district, rings }
})
const cities = {
  Lucknow: [26.85, 80.95], Varanasi: [25.32, 82.97], Prayagraj: [25.43, 81.85], Kanpur: [26.45, 80.35],
  Gorakhpur: [26.76, 83.37], Bahraich: [27.57, 81.6], Barabanki: [26.93, 81.19], Agra: [27.18, 78.01],
  Meerut: [28.98, 77.71], Noida: [28.57, 77.32], Bareilly: [28.37, 79.43], Jhansi: [25.45, 78.57],
  Banda: [25.48, 80.34], Sitapur: [27.57, 80.68], Ayodhya: [26.8, 82.2], Shravasti: [27.68, 81.93],
  Hardoi: [27.4, 80.13], Aligarh: [27.88, 78.08], Mathura: [27.49, 77.67], Ghaziabad: [28.67, 77.45],
}
const pins = Object.fromEntries(Object.entries(cities).map(([n, [la, lo]]) => [n, proj([lo, la])]))
fs.writeFileSync(new URL('./data/up-districts.json', import.meta.url), JSON.stringify({ districts, pins }))
const pts = districts.reduce((a, d) => a + d.rings.flat(2).length, 0)
console.log('districts', districts.length, 'points', pts)
