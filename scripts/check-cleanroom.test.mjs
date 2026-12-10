import { createHash } from 'node:crypto'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  checkFiles,
  extractLiterals,
  matchLiteral,
  normalize,
  parseBlocklist,
  parseIdentifiers,
} from './check-cleanroom.mjs'

const sha = (s) => createHash('sha256').update(s, 'utf8').digest('hex')
const values = (src, ext = '.ts') => extractLiterals(src, ext).map((l) => l.value)

describe('normalize', () => {
  it('lowercases, folds punctuation runs and whitespace, keeps umlauts and ß', () => {
    expect(normalize('  Größe: 12,5 °C -- Über_All!  ')).toBe('größe 12 5 c über_all')
  })
})

describe('extractLiterals', () => {
  it('extracts all three quote styles and handles escapes', () => {
    expect(values(`const a = 'it\\'s'; const b = "x \\"y\\""; const c = \`t\``)).toEqual([
      "it's",
      'x "y"',
      't',
    ])
  })

  it('skips comments', () => {
    expect(values(`// don't\n/* it's */ const a = 'ok'`)).toEqual(['ok'])
  })

  it('replaces template substitutions with a space', () => {
    expect(values('`a ${f({ b: 1 })} c`')).toEqual(['a   c'])
  })

  it('extracts markup text nodes from tsx', () => {
    expect(values('<p class="x">Hallo Welt</p>', '.tsx')).toEqual(['x', 'Hallo Welt'])
  })
})

describe('matchLiteral', () => {
  const blocklist = parseBlocklist(
    ['# comment', `full ${sha('one two three four five six')}`, `n6 ${sha('c d e f g h')}`].join(
      '\n',
    ),
  )

  it('matches the full-string hash after normalisation', () => {
    expect(matchLiteral('One, two; THREE four-five six!', blocklist)).toBe('full string')
  })

  it('matches any 6-token window', () => {
    expect(matchLiteral('a b C d e f g h i', blocklist)).toBe('6-token window')
  })

  it('passes unrelated text', () => {
    expect(matchLiteral('c d e f g', blocklist)).toBeNull()
  })
})

describe('checkFiles', () => {
  it('reports identifiers and banned strings with file and line', () => {
    const dir = mkdtempSync(join(tmpdir(), 'cleanroom-'))
    const file = join(dir, 'a.ts')
    writeFileSync(
      file,
      `const ok = 1\nconst brand = 'ACME app'\nconst s = "one two three four five six"\n`,
    )
    const problems = checkFiles(
      [file],
      parseIdentifiers('# c\nacme\n'),
      parseBlocklist(`full ${sha('one two three four five six')}`),
      dir,
    )
    expect(problems).toEqual([
      'a.ts:2: banned identifier /acme/',
      'a.ts:3: banned string (full string): "one two three four five six"',
    ])
  })
})
