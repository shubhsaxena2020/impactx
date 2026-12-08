import { useState } from 'react'
import { districts, districtPoints } from './upMap'
import { projects } from '../community/seed'

export default function DistrictMap({
  selected,
  onSelect,
}: {
  selected: string
  onSelect: (name: string) => void
}) {
  const [hovered, setHovered] = useState('')
  return (
    <div className="ix-district-map">
      <svg
        viewBox="0 0 640 450"
        role="group"
        aria-label="Uttar Pradesh: 75 district boundaries. Select a district to see demo projects."
      >
        {districts.map((district) => (
          <path
            key={district.name}
            d={district.path}
            fillRule="evenodd"
            className="ix-district"
            data-selected={selected === district.seedName}
            role="button"
            tabIndex={0}
            aria-label={`Select ${district.name} district`}
            aria-pressed={selected === district.seedName}
            onPointerEnter={() => setHovered(district.name)}
            onPointerLeave={() => setHovered('')}
            onFocus={() => setHovered(district.name)}
            onBlur={() => setHovered('')}
            onClick={() => onSelect(district.seedName)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault()
                onSelect(district.seedName)
              }
            }}
          >
            <title>{district.name}</title>
          </path>
        ))}
        {Object.entries(districtPoints)
          .filter(([name]) => projects.some((project) => project.district === name))
          .map(([name, [x, y]]) => (
            <g
              key={name}
              className="ix-map-pin"
              role="button"
              tabIndex={0}
              aria-label={`Show projects in ${name}`}
              aria-pressed={selected === name}
              onClick={() => onSelect(name)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault()
                  onSelect(name)
                }
              }}
            >
              <title>
                {name}: {projects.filter((project) => project.district === name).length} demo
                projects
              </title>
              <circle cx={x} cy={y} r="13" fill="transparent" />
              <circle
                cx={x}
                cy={y}
                r={selected === name ? 6 : 3.5}
                fill={selected === name ? '#fff0c6' : '#c7e1db'}
                stroke="#0b2330"
                strokeWidth="1.5"
              />
              {['Lucknow', 'Varanasi', 'Agra', 'Jhansi', 'Meerut', 'Gorakhpur'].includes(name) && (
                <text x={x + 9} y={y - 8}>
                  {name}
                </text>
              )}
            </g>
          ))}
      </svg>
      <div className="ix-map-hover" aria-live="polite">
        {hovered || 'Explore 75 districts'}
        <span>District boundaries · project pins from demo data</span>
      </div>
    </div>
  )
}
