import { expect, it } from 'vitest'
import { parseMembers } from './import'
it('parses CSV headers, quoted interests, escaped quotes, tabs and weekly slots', () => {
  const parsed = parseMembers(
    'name,email,level,interests,availability\nIra Soni,ira@example.com,Beginner,"Python, Data science",Sat morning;Sun morning',
  )
  expect(parsed[0].interests).toBe('Python, Data science')
  expect(parsed[0].availability).toEqual(['Sat morning', 'Sun morning'])
  expect(parseMembers('Ira\tira@example.com\tBeginner\tPython\tSat morning')).toHaveLength(1)
  expect(
    parseMembers('Ira,ira@example.com,Beginner,"The ""Python"" path",Sat morning')[0].interests,
  ).toBe('The "Python" path')
})
it('rejects malformed and empty lists with a useful error', () => {
  expect(() => parseMembers('')).toThrow('Paste at least one member')
  expect(() => parseMembers('Ira,ira@example.com')).toThrow('Line 1')
  expect(() => parseMembers('Ira,ira@example.com,Beginner,"Python,Sat morning')).toThrow('Line 1')
})
