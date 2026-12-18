import type {
  VocabProvider,
  VocabProviderAuth,
  VocabProviderBaseUrl,
  VocabSourceDocument,
  VocabSourcePatchOperation,
} from '@endge/core'

import { Endge } from '@endge/core'

export type VocabFormProviderKind = 'none' | VocabProvider['kind']

export type VocabFormPatchResult
  = | { ok: true, source: string, changed: boolean }
    | { ok: false, message: string }

/**
 * Последовательно применяет точечные правки формы. Результат публикуется только целиком валидным:
 * промежуточная ошибка оставляет исходный Source без изменений.
 */
export function applyVocabSourcePatches(source: string, operations: readonly VocabSourcePatchOperation[]): VocabFormPatchResult {
  let next = source
  for (const operation of operations) {
    const result = Endge.source.patch<VocabSourcePatchOperation, VocabSourceDocument>('vocab', next, operation)
    if (!result.ok) {
      const diagnostic = (result.diagnostics as Array<{ severity?: string, message?: string }> | undefined)
        ?.find(item => item.severity === 'error')
      return { ok: false, message: diagnostic?.message ?? result.message ?? 'Vocab source patch failed.' }
    }
    next = result.source
  }
  return { ok: true, source: next, changed: next !== source }
}

/**
 * Строит правки смены источника: provider заменяется целиком, cache снимается вне REST.
 * Адрес и авторизация переносятся из прежнего provider, чтобы переключение не теряло настройки.
 */
export function providerKindOperations(
  document: VocabSourceDocument,
  kind: VocabFormProviderKind,
  defaults: { identity: string, url: VocabProviderBaseUrl },
): VocabSourcePatchOperation[] {
  const current = document.provider
  if ((current?.kind ?? 'none') === kind) {
    return []
  }
  const auth = normalizeVocabAuth(current?.auth)
  const url = (current?.kind === 'rest' ? current.endpoint : current?.baseUrl) || defaults.url
  const cacheReset: VocabSourcePatchOperation[] = document.cache ? [{ type: 'set-cache', cache: null }] : []
  if (kind === 'none') {
    return [...cacheReset, { type: 'set-provider', provider: null }]
  }
  if (kind === 'rest') {
    return [{ type: 'set-provider', provider: { kind: 'rest', endpoint: url, path: '', method: 'GET', auth } }]
  }
  return [...cacheReset, {
    type: 'set-provider',
    provider: { kind: 'payload', baseUrl: url, collection: defaults.identity || 'items', auth },
  }]
}

export function normalizeVocabAuth(auth: VocabProvider['auth'] | undefined): VocabProviderAuth {
  if (auth?.mode === 'profile') {
    return { mode: 'profile', profile: String(auth.profile ?? '') }
  }
  return { mode: auth?.mode === 'none' ? 'none' : 'inherit' }
}
