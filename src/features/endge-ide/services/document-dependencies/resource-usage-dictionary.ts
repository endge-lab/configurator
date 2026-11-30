import type { Node } from 'jsonc-parser'
import type { DictionaryEntry } from './resource-usage.types'

import { parseTree } from 'jsonc-parser'

export function readDictionaryEntries(tree: Node | undefined): DictionaryEntry[] {
  const entries: DictionaryEntry[] = []
  for (const property of tree?.children ?? []) {
    const [key, value] = property.children ?? []
    if (key?.type === 'string' && value?.type === 'object') {
      visit(value, key.value, [])
    }
  }
  return entries

  function visit(object: Node, locale: string, path: string[]): void {
    for (const property of object.children ?? []) {
      const [key, value] = property.children ?? []
      if (key?.type !== 'string' || !value) {
        continue
      }
      const parts = [...path, key.value as string]
      if (value.type === 'object') {
        visit(value, locale, parts)
      }
      else if (value.type !== 'null') {
        entries.push({
          start: property.offset,
          end: property.offset + property.length,
          path: parts.join('.'),
          locale,
        })
      }
    }
  }
}

export function parseDictionary(source: string): { entries: DictionaryEntry[], invalid: boolean } {
  const errors: Parameters<typeof parseTree>[1] = []
  const tree = parseTree(source, errors, { disallowComments: true })
  const entries = readDictionaryEntries(tree)
  for (const entry of entries) {
    // Indentation and a trailing comma still belong to the authored key's line.
    let start = entry.start
    while (start > 0 && (source[start - 1] === ' ' || source[start - 1] === '\t')) {
      start--
    }
    if (start === 0 || source[start - 1] === '\n' || source[start - 1] === '\r') {
      entry.start = start
    }

    let end = entry.end
    if (source[end] === ',') {
      end++
    }
    while (source[end] === ' ' || source[end] === '\t') {
      end++
    }
    if (end === source.length || source[end] === '\n' || source[end] === '\r') {
      entry.end = end
    }
  }
  return { entries, invalid: errors.length > 0 || tree?.type !== 'object' }
}
