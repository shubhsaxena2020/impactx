import geometry from '../../scripts/models/data/up-districts.json'

// The same projected, simplified district boundaries used by the model preparation script.
const points = geometry.districts.flatMap((district) => district.rings.flat(2))
const minX = Math.min(...points.map(([x]) => x))
const maxX = Math.max(...points.map(([x]) => x))
const minY = Math.min(...points.map(([, y]) => y))
const maxY = Math.max(...points.map(([, y]) => y))
const scale = Math.min(580 / (maxX - minX), 390 / (maxY - minY))
const offsetX = (640 - (maxX - minX) * scale) / 2
const offsetY = (450 - (maxY - minY) * scale) / 2
export const mapPoint = (x: number, y: number): [number, number] => [
  offsetX + (x - minX) * scale,
  offsetY + (maxY - y) * scale,
]

export const seedDistrict = (name: string) =>
  ({ 'Kanpur Nagar': 'Kanpur', 'Gautam Buddha Nagar': 'Noida', Shrawasti: 'Shravasti' })[name] ??
  name

export const districts = geometry.districts.map((district) => ({
  name: district.name,
  seedName: seedDistrict(district.name),
  path: district.rings
    .map((polygon) =>
      polygon
        .map(
          (ring) =>
            ring
              .map(
                ([x, y], i) =>
                  `${i ? 'L' : 'M'}${mapPoint(x, y)
                    .map((n) => n.toFixed(2))
                    .join(',')}`,
              )
              .join(' ') + 'Z',
        )
        .join(' '),
    )
    .join(' '),
}))

export const districtPoints = Object.fromEntries(
  Object.entries(geometry.pins).map(([name, point]) => [name, mapPoint(point.x, point.y)]),
)
