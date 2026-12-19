import type { EndgeLiveDomainDocument } from '@endge/core'
import type { ServiceBackendModulesHttpAdapter, SharedModuleDraft, SharedModuleTransferRequest, SharedModuleUsageReference } from '@/features/endge-ide/adapters/backend/ServiceBackendModulesHttp_Adapter'

import { Endge, listSourceReferences, rewriteSourceReferences, SHARED_MODULE_PLAIN_KEYS } from '@endge/core'

// Collections a shared module may own (same list as the Backend contract).
export const SHARED_MODULE_COLLECTIONS = Object.keys(SHARED_MODULE_PLAIN_KEYS)

export function currentWorkspaceIdentity(): string {
  if (!Endge.workspace.isLoaded) {
    throw new Error('Workspace is not loaded')
  }
  return Endge.workspace.current.identity
}

// Revision guard of workspace-level changes such as module links.
export function currentWorkspaceRevision(): number {
  const revision = Endge.domainRepository.getLoadedSnapshot()?.workspace.state.revision
  if (typeof revision !== 'number') {
    throw new TypeError('Workspace revision is unavailable; reload the domain')
  }
  return revision
}

/**
 * Saved references of the current workspace to a module, from the same read API
 * as the module "Usage" section. The disconnect dialog blocks while it is not empty.
 */
export function loadWorkspaceModuleUsage(transport: ServiceBackendModulesHttpAdapter, module: string, signal?: AbortSignal): Promise<SharedModuleUsageReference[]> {
  return transport.workspaceUsage(currentWorkspaceIdentity(), module, signal)
}

export async function setModuleConnected(transport: ServiceBackendModulesHttpAdapter, module: string, connected: boolean): Promise<boolean> {
  const result = await transport.setLink(currentWorkspaceIdentity(), module, connected, currentWorkspaceRevision())
  return result.changed
}

export interface TransferCandidate {
  collection: string
  identity: string
  displayName: string
  revision: number
}

export interface TransferPlan {
  module: string
  documents: TransferCandidate[]
  // Dependent workspace documents whose references switch to module:entity.
  rewrites: Array<{ collection: string, identity: string, displayName: string, revision: number, source: string, references: number }>
  // Local documents the moved documents depend on; they must move too or be replaced.
  requiredDependencies: Array<{ collection: string, identity: string, from: string }>
  // Workspace-bound references kept in the consumer workspace (auth profiles, vocabs...).
  workspaceBound: Array<{ collection: string, identity: string, from: string }>
  conflicts: string[]
}

function liveDocuments(): Array<{ collection: string, document: EndgeLiveDomainDocument }> {
  const snapshot = Endge.domainRepository.getLoadedSnapshot()
  if (!snapshot) {
    return []
  }
  return Object.entries(snapshot.documents).flatMap(([collection, documents]) =>
    (documents ?? []).filter(document => document.state.deletedAt == null).map(document => ({ collection, document })))
}

/**
 * Builds the "Move to module" plan with the Core reference graph (AST), never by
 * string search. Drag-and-drop and the context action use this same plan.
 */
export function buildTransferPlan(module: string, selected: readonly { collection: string, identity: string }[]): TransferPlan {
  const all = liveDocuments()
  const moved = new Map(selected.map(item => [`${item.collection}:${item.identity}`, item]))
  const plan: TransferPlan = { module, documents: [], rewrites: [], requiredDependencies: [], workspaceBound: [], conflicts: [] }
  const published = Endge.domain.sharedModules.get(module)
  for (const { collection, document } of all) {
    const key = `${collection}:${String(document.identity)}`
    if (!moved.has(key)) {
      continue
    }
    if (!SHARED_MODULE_COLLECTIONS.includes(collection)) {
      plan.conflicts.push(`${key}: this document kind stays in the workspace`)
      continue
    }
    if (published?.documents?.[collection]?.some(item => item.identity === document.identity)) {
      plan.conflicts.push(`${key}: the module already has a document with this identity`)
    }
    plan.documents.push({ collection, identity: String(document.identity), displayName: String(document.displayName ?? document.identity), revision: document.state.revision })
    const source = typeof document.source === 'string' ? document.source : ''
    for (const reference of listSourceReferences(collection, source)) {
      const targetKey = `${reference.collection}:${reference.identity}`
      if (!reference.collection || moved.has(targetKey) || reference.identity.includes(':')) {
        continue
      }
      const exists = all.some(item => item.collection === reference.collection && item.document.identity === reference.identity)
      if (!exists) {
        continue
      }
      const entry = { collection: reference.collection, identity: reference.identity, from: key }
      if (SHARED_MODULE_COLLECTIONS.includes(reference.collection)) {
        plan.requiredDependencies.push(entry)
      }
      else {
        plan.workspaceBound.push(entry)
      }
    }
  }
  for (const { collection, document } of all) {
    const key = `${collection}:${String(document.identity)}`
    if (moved.has(key) || typeof document.source !== 'string') {
      continue
    }
    let count = 0
    const source = rewriteSourceReferences(collection, document.source, (reference) => {
      if (!reference.collection || !moved.has(`${reference.collection}:${reference.identity}`)) {
        return null
      }
      count += 1
      return `${module}:${reference.identity}`
    })
    if (count > 0) {
      plan.rewrites.push({ collection, identity: String(document.identity), displayName: String(document.displayName ?? document.identity), revision: document.state.revision, source, references: count })
    }
  }
  return plan
}

export function transferRequest(plan: TransferPlan, draftSequence: number, options: { targetFolder?: string, exported: boolean, requestId?: string }): SharedModuleTransferRequest {
  return {
    requestId: options.requestId ?? crypto.randomUUID(),
    expectedDraftSequence: draftSequence,
    ...(options.targetFolder ? { targetFolder: options.targetFolder } : {}),
    documents: plan.documents.map(item => ({ type: item.collection, identity: item.identity, revision: item.revision, exported: options.exported })),
    rewrites: plan.rewrites.map(item => ({ type: item.collection, identity: item.identity, revision: item.revision, source: item.source })),
  }
}

// Внутренние документы, достижимые от экспортов по графу ссылок Core, доставляются подписчикам.
export function deliveredClosure(module: string, value: SharedModuleDraft): string[] {
  const own = new Map(value.documents.map(document => [`${document.type}:${document.identity}`, document]))
  const pending = value.documents.filter(document => document.exported)
  const delivered = new Set(pending.map(document => `${document.type}:${document.identity}`))
  while (pending.length) {
    const document = pending.pop()!
    const source = typeof document.data.source === 'string' ? document.data.source : ''
    const targets = listSourceReferences(document.type, source).map((reference) => {
      const identity = reference.identity.startsWith(`${module}:`) ? reference.identity.slice(module.length + 1) : reference.identity
      return `${reference.collection}:${identity}`
    })
    if (document.type === 'updates' && typeof document.data.storeIdentity === 'string') {
      targets.push(`stores:${document.data.storeIdentity}`)
    }
    for (const key of targets) {
      const target = own.get(key)
      if (target && !delivered.has(key)) {
        delivered.add(key)
        pending.push(target)
      }
    }
  }
  return [...delivered].filter(key => !own.get(key)?.exported)
}
