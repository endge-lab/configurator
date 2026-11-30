import type { SourceEngineCompileContext } from '@endge/core'

export type ResourceType = 'style' | 'i18n-bundles'
export type UsageDocumentType = ResourceType | 'composition' | 'component-sfc' | 'default-filter'

export interface UsageDocument {
  type: UsageDocumentType
  identity: string
}

export interface UsageSource extends UsageDocument {
  label: string
  source: string
  active: boolean
  revision: number
}

export interface UsageLocation {
  document: UsageDocument
  revision: number
  offset: number
  line: number
  column: number
  preview: string
  symbol: string
  conditional?: boolean
}

export interface UsageBranch {
  id: string
  label: string
  document: UsageDocument
  aliases: string[]
  locations: UsageLocation[]
  children: UsageBranch[]
}

export interface DictionaryEntry {
  start: number
  end: number
  path: string
  locale: string
}

export interface ResourceUsageResult {
  branches: UsageBranch[]
  byKey: Map<string, UsageBranch[]>
  entries: DictionaryEntry[]
  sourceInvalid: boolean
  skipped: number
}

export interface ResourceUsageInput {
  target: UsageSource & { type: ResourceType }
  compositions: string[]
  componentTags: { tag: string, identity: string }[]
  context: SourceEngineCompileContext['sourceContext']
  fallbackLocale: string
}

export type ResourceUsageRequest
  = { kind: 'analyze', id: number, input: ResourceUsageInput }
    | { kind: 'cancel', id: number }
    | { kind: 'sources', id: number, sources: UsageSource[], omitted: UsageDocument[] }

export type ResourceUsageResponse
  = { kind: 'read', id: number, documents: UsageDocument[] }
    | { kind: 'result', id: number, result: ResourceUsageResult }
    | { kind: 'error', id: number }

export function usageDocumentKey({ type, identity }: UsageDocument): string {
  return `${type}:${identity}`
}

export function dictionaryLookupKey(locale: string, path: string): string {
  return `${locale}\0${path}`
}

export function dictionaryEntryAt(entries: readonly DictionaryEntry[], offset: number): DictionaryEntry | undefined {
  let low = 0
  let high = entries.length
  while (low < high) {
    const middle = (low + high) >>> 1
    if (entries[middle]!.start <= offset) {
      low = middle + 1
    }
    else {
      high = middle
    }
  }
  const entry = entries[low - 1]
  return entry && offset <= entry.end ? entry : undefined
}
