import { expect, it } from 'vitest'
import { districts, districtPoints, seedDistrict } from './upMap'

it('preserves all 75 named district boundaries and projects seed pins into the SVG', () => {
  expect(districts).toHaveLength(75)
  expect(new Set(districts.map((d) => d.name)).size).toBe(75)
  for (const district of districts) {
    expect(district.path).toMatch(/^M/)
    expect(district.path).not.toContain('NaN')
  }
  for (const [x, y] of Object.values(districtPoints)) {
    expect(x).toBeGreaterThan(0)
    expect(x).toBeLessThan(640)
    expect(y).toBeGreaterThan(0)
    expect(y).toBeLessThan(450)
  }
  expect(seedDistrict('Kanpur Nagar')).toBe('Kanpur')
  expect(seedDistrict('Gautam Buddha Nagar')).toBe('Noida')
})
