import type { Level, Member } from './types'
export function parseMembers(text: string): Omit<Member, 'id'>[] {
  const lines = text
    .trim()
    .split(/\r?\n/)
    .filter((line) => line.trim())
  if (!lines.length) throw new Error('Paste at least one member.')
  const rows = lines
    .map((line, index) => {
      const delimiter = line.includes('\t') ? '\t' : ','
      const fields: string[] = []
      let value = ''
      let quoted = false
      for (let i = 0; i < line.length; i++) {
        const ch = line[i]
        if (ch === '"') {
          if (quoted && line[i + 1] === '"') {
            value += '"'
            i++
          } else quoted = !quoted
        } else if (ch === delimiter && !quoted) {
          fields.push(value.trim())
          value = ''
        } else value += ch
      }
      fields.push(value.trim())
      if (quoted || fields.length !== 5)
        throw new Error(
          `Line ${index + 1}: use five columns: name, email, level, interests, availability. Quote values containing commas.`,
        )
      return fields
    })
    .filter(
      (row, i) => !(i === 0 && row[0].toLowerCase() === 'name' && row[1].toLowerCase() === 'email'),
    )
  if (!rows.length) throw new Error('Add member rows below the header.')
  return rows.map(([name, email, level, interests, availability]) => ({
    name,
    email,
    level: level as Level,
    interests,
    availability: availability
      .split(';')
      .map((t) => t.trim())
      .filter(Boolean),
  }))
}
