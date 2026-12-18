import type { VocabSourceDocument } from '@endge/core'

import { Endge, readVocabItemsOutputForm } from '@endge/core'
import { describe, expect, it } from 'vitest'

import { applyVocabSourcePatches, providerKindOperations } from '@/features/endge-ide/services/vocab-source-form/vocab-source-form'

function documentOf(source: string): VocabSourceDocument {
  const parsed = Endge.source.parse<VocabSourceDocument>('vocab', source)
  if (!parsed.ok || !parsed.document) {
    throw new Error(`Source is invalid: ${JSON.stringify(parsed.diagnostics)}`)
  }
  return parsed.document
}

function patch(source: string, operations: Parameters<typeof applyVocabSourcePatches>[1]): string {
  const result = applyVocabSourcePatches(source, operations)
  if (!result.ok) {
    throw new Error(result.message)
  }
  return result.source
}

describe('форма Vocab редактирует Source точечно', () => {
  it('создаёт рабочий REST-словарь из шаблона и читает его обратно', () => {
    let source = Endge.source.createDefault('vocab')
    source = patch(source, providerKindOperations(documentOf(source), 'rest', { identity: 'airlines', url: 'https://' }))
    source = patch(source, [
      { type: 'set-provider-field', field: 'endpoint', value: { kind: 'env', name: 'ENDPOINT_LOCAL_API' } },
      { type: 'set-provider-field', field: 'path', value: '/vocabs/airlines' },
      { type: 'set-items-path', path: 'items' },
      { type: 'set-cache', cache: { storage: 'indexeddb' } },
    ])

    expect(source).toBe(`defineVocab({
  provider: rest({
    endpoint: env('ENDPOINT_LOCAL_API'),
    path: '/vocabs/airlines',
    method: 'GET',
    auth: { mode: 'inherit' },
  }),
  cache: { storage: 'indexeddb' },
  outputs: {
    items: output()
      .from(response('items')),
  },
})
`)
    const document = documentOf(source)
    expect(document.provider).toEqual({
      kind: 'rest',
      endpoint: { kind: 'env', name: 'ENDPOINT_LOCAL_API' },
      path: '/vocabs/airlines',
      method: 'GET',
      auth: { mode: 'inherit' },
    })
    expect(document.cache).toEqual({ storage: 'indexeddb' })
    expect(readVocabItemsOutputForm(document)).toEqual({ kind: 'simple', path: 'items', transforms: 0 })
  })

  it('правка из Source видна форме, правка формы сохраняет комментарии, Mock и преобразования', () => {
    const authored = `defineVocab({
  provider: rest({
    endpoint: 'https://api.test', // dev stand
    path: '/vocabs/airlines',
    method: 'GET',
    auth: { mode: 'inherit' },
  }),
  cache: { storage: 'indexeddb' },
  mock: mock('fixtures').path('airlines'),
  outputs: {
    // authored pipeline
    items: output()
      .from(response('data.items'))
      .convert('normalize-code', { uppercase: true }),
  },
})
`
    expect(readVocabItemsOutputForm(documentOf(authored))).toEqual({ kind: 'simple', path: 'data.items', transforms: 1 })

    const next = patch(authored, [{ type: 'set-provider-field', field: 'auth', value: { mode: 'none' } }])
    expect(next).toBe(authored.replace(`auth: { mode: 'inherit' }`, `auth: { mode: 'none' }`))
  })

  it('переход на Payload снимает cache и переносит адрес и авторизацию', () => {
    const rest = `defineVocab({
  provider: rest({
    endpoint: env('ENDPOINT_LOCAL_API'),
    method: 'GET',
    auth: { mode: 'none' },
  }),
  cache: { storage: 'indexeddb' },
  outputs: { items: output().from(response('items')) },
})
`
    const payload = patch(rest, providerKindOperations(documentOf(rest), 'payload', { identity: 'airlines', url: 'https://' }))
    const document = documentOf(payload)
    expect(document.cache).toBeNull()
    expect(document.provider).toEqual({
      kind: 'payload',
      baseUrl: { kind: 'env', name: 'ENDPOINT_LOCAL_API' },
      collection: 'airlines',
      auth: { mode: 'none' },
    })
    expect(payload).toContain(`outputs: { items: output().from(response('items')) },`)
  })

  it('не публикует частично применённую последовательность правок', () => {
    const source = `defineVocab({\n  provider: rest({ endpoint: 'https://api.test' }),\n  outputs: { items: output().from(response()) },\n})\n`
    const result = applyVocabSourcePatches(source, [
      { type: 'set-cache', cache: { storage: 'indexeddb' } },
      { type: 'set-provider-field', field: 'endpoint', value: '' },
    ])
    expect(result).toEqual({ ok: false, message: expect.stringContaining('rest.endpoint') })
  })

  it('не меняет невалидный Source', () => {
    const invalid = `defineVocab({ provider: rest({ endpoint: 'https://api.test', method: 'POST' }), outputs: { items: output().from(response()) } })`
    const result = applyVocabSourcePatches(invalid, [{ type: 'set-cache', cache: { storage: 'indexeddb' } }])
    expect(result.ok).toBe(false)
  })
})
