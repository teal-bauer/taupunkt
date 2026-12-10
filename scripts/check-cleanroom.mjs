#!/usr/bin/env node
// Clean-room check over shipped files: banned structural identifiers and hashed original strings.
// Hash format and normalisation are defined in docs/cleanroom.md and must not drift.
import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { extname, join, relative } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const SHIPPED = ['src', 'index.html', 'public']
const TEXT_EXT = new Set([
  '.ts',
  '.tsx',
  '.js',
  '.mjs',
  '.html',
  '.json',
  '.css',
  '.svg',
  '.txt',
  '.webmanifest',
])
const MARKUP_EXT = new Set(['.html', '.tsx', '.svg'])

export function normalize(s) {
  return s
    .toLowerCase()
    .replace(/[^\p{L}\p{N}_\s]+/gu, ' ')
    .replace(/\s+/gu, ' ')
    .trim()
}

const sha256 = (s) => createHash('sha256').update(s, 'utf8').digest('hex')

export function parseBlocklist(text) {
  const full = new Set()
  const n6 = new Set()
  for (const line of text.split('\n')) {
    const [kind, hex] = line.trim().split(/\s+/)
    if (kind === 'full') full.add(hex)
    else if (kind === 'n6') n6.add(hex)
  }
  return { full, n6 }
}

export function parseIdentifiers(text) {
  return text
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('#'))
    .map((l) => new RegExp(l, 'i'))
}

/** Returns the reason a literal is banned, or null. */
export function matchLiteral(literal, blocklist) {
  const norm = normalize(literal)
  if (!norm) return null
  if (blocklist.full.has(sha256(norm))) return 'full string'
  const tokens = norm.split(' ')
  for (let i = 0; i + 6 <= tokens.length; i++) {
    if (blocklist.n6.has(sha256(tokens.slice(i, i + 6).join(' ')))) return '6-token window'
  }
  return null
}

const lineAt = (src, index) => src.slice(0, index).split('\n').length

/**
 * Extracts '…', "…" and `…` literals from script-like source, skipping // and /* comments.
 * Template substitutions are replaced by a space. Markup text between tags is extracted
 * as well, since JSX and HTML text nodes carry user-visible strings without quotes.
 */
export function extractLiterals(src, ext) {
  const out = []
  const isScript = ext !== '.html' && ext !== '.json' && ext !== '.svg'
  let i = 0
  while (i < src.length) {
    const c = src[i]
    if (isScript && c === '/' && src[i + 1] === '/') {
      i = src.indexOf('\n', i)
      if (i < 0) break
      continue
    }
    if (isScript && c === '/' && src[i + 1] === '*') {
      const end = src.indexOf('*/', i + 2)
      i = end < 0 ? src.length : end + 2
      continue
    }
    if (ext === '.html' && src.startsWith('<!--', i)) {
      const end = src.indexOf('-->', i + 4)
      i = end < 0 ? src.length : end + 3
      continue
    }
    if (c === '"' || c === "'" || c === '`') {
      const start = i
      let value = ''
      i++
      while (i < src.length && src[i] !== c) {
        if (src[i] === '\\') {
          value += src[i + 1] ?? ''
          i += 2
        } else if (c === '`' && src[i] === '$' && src[i + 1] === '{') {
          let depth = 1
          i += 2
          while (i < src.length && depth > 0) {
            if (src[i] === '{') depth++
            else if (src[i] === '}') depth--
            i++
          }
          value += ' '
        } else if (c !== '`' && src[i] === '\n' && ext !== '.html') {
          break
        } else {
          value += src[i++]
        }
      }
      out.push({ value, line: lineAt(src, start) })
      i++
      continue
    }
    i++
  }
  if (MARKUP_EXT.has(ext)) {
    for (const m of src.matchAll(/>([^<>{}]*[\p{L}][^<>{}]*)</gu)) {
      out.push({ value: m[1], line: lineAt(src, m.index) })
    }
  }
  return out
}

function walk(path) {
  if (!existsSync(path)) return []
  if (statSync(path).isFile()) return [path]
  return readdirSync(path).flatMap((name) => walk(join(path, name)))
}

export function checkFiles(files, identifiers, blocklist, root = ROOT) {
  const problems = []
  for (const file of files) {
    const ext = extname(file)
    if (!TEXT_EXT.has(ext)) continue
    const src = readFileSync(file, 'utf8')
    const rel = relative(root, file)
    src.split('\n').forEach((text, n) => {
      for (const re of identifiers) {
        if (re.test(text)) problems.push(`${rel}:${n + 1}: banned identifier /${re.source}/`)
      }
    })
    for (const { value, line } of extractLiterals(src, ext)) {
      const reason = matchLiteral(value, blocklist)
      if (reason)
        problems.push(`${rel}:${line}: banned string (${reason}): ${JSON.stringify(value)}`)
    }
  }
  return problems
}

function main() {
  const identifiers = parseIdentifiers(
    readFileSync(join(ROOT, 'scripts/banned-identifiers.txt'), 'utf8'),
  )
  const blocklist = parseBlocklist(
    readFileSync(join(ROOT, 'scripts/banned-strings.sha256'), 'utf8'),
  )
  const files = SHIPPED.flatMap((p) => walk(join(ROOT, p)))
  const problems = checkFiles(files, identifiers, blocklist)
  if (problems.length) {
    console.error(problems.join('\n'))
    console.error(`cleanroom: ${problems.length} problem(s)`)
    process.exit(1)
  }
  console.log(
    `cleanroom: ok (${files.length} files, ${blocklist.full.size} full + ${blocklist.n6.size} n6 hashes, ${identifiers.length} identifiers)`,
  )
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main()
