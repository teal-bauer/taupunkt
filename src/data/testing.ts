import type { KeyValueStore } from './storage'

/** In-memory store; throws QuotaExceededError when a value exceeds `maxValueLength`. */
export function memoryStore(
  maxValueLength = Infinity,
): KeyValueStore & { map: Map<string, string> } {
  const map = new Map<string, string>()
  return {
    map,
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => {
      if (v.length > maxValueLength) throw new DOMException('full', 'QuotaExceededError')
      map.set(k, v)
    },
    removeItem: (k) => void map.delete(k),
  }
}
