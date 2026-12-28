import type { DeliveryModule, ModuleArtifactLoader, ModuleManifest, ModuleReference } from '@endge/core'
import type { VueModuleExports, VueModuleHost } from '@endge/ui-vue'
import { moduleManifestHasCode, readTimelinePresetDefinitions } from '@endge/core'
import { createVueModuleArtifact } from '@endge/ui-vue'
import { unzipSync } from 'fflate'

export interface CatalogModule {
  id: string
  identity: string
  name: string
  description: string
  revision: number
}

export interface ArchivedCatalogModule extends CatalogModule {
  deletedAt: string
}

export interface CatalogModuleVersion {
  version: string
  manifest: ModuleManifest
  sha256: string
  size: number
  hasCss: boolean
  publishedBy: string
  publishedAt: string
}

export interface CatalogModuleDetail extends CatalogModule {
  versions: CatalogModuleVersion[]
}

interface CatalogVersionDescriptor extends CatalogModuleVersion {
  moduleArchived?: boolean
  archiveUrl: string
  assets: { js?: string, css?: string, timelinePresets?: string }
}

export interface SharedModuleExport {
  reference: string
  kind: string
  contract?: string
  label: string
}

export interface SharedModuleCommitRef {
  id: string
  sequence: number
  createdAt: string
}

export interface CatalogModuleCard extends CatalogModule {
  archived: boolean
  lastCommit?: SharedModuleCommitRef
  exports: SharedModuleExport[]
}

export interface SharedModuleActor {
  id: string
  username?: string
  displayName?: string
}

export interface SharedModuleFolder {
  id: string
  identity: string
  displayName: string
  description?: string | null
  parentIdentity?: string | null
  revision: number
}

export interface SharedModuleDocument {
  id: string
  type: string
  identity: string
  displayName: string
  description?: string | null
  folderIdentity?: string | null
  data: Record<string, unknown>
  exported: boolean
  revision: number
  deletedAt?: string | null
  updatedBy?: SharedModuleActor
  updatedAt?: string
}

export interface SharedModuleResource {
  id: string
  kind: 'renderer' | 'timeline-preset'
  contract: string
  label: string
  description?: string | null
  folderIdentity?: string | null
  artifactId?: string | null
  entrypoint?: string | null
  definition?: Record<string, unknown> | null
  revision: number
}

export interface SharedModuleArtifact {
  id: string
  sha256: string
  hasCss: boolean
  size: number
  manifest: { identity: string, formatVersion: number, hostApi: number, exports: Array<{ id: string, kind: string, contract: string, entrypoint: string, label?: string }> }
  createdAt: string
}

export interface SharedModuleCommit {
  id: string
  parentCommitId?: string | null
  sequence: number
  changeSequence: number
  message: string
  operation: 'commit' | 'restore' | 'transfer'
  restoredFromId?: string | null
  contentHash: string
  createdBy: SharedModuleActor
  createdAt: string
  current: boolean
}

/** Live state of a module: subscribers see it at once; commits are history checkpoints. */
export interface SharedModuleState {
  module: CatalogModule & { deletedAt?: string | null }
  archived: boolean
  changeSequence: number
  lastCommit?: SharedModuleCommit | null
  hasUncommittedChanges: boolean
  folders: SharedModuleFolder[]
  documents: SharedModuleDocument[]
  resources: SharedModuleResource[]
  artifacts: SharedModuleArtifact[]
}

/** One change in the module history: a document, folder or resource snapshot. */
export interface SharedModuleRevision {
  accessTokenId?: string
  accessTokenName?: string
  id: string
  changeSequence: number
  kind: 'document' | 'folder' | 'resource'
  type?: string
  entityId: string
  identity: string
  displayName: string
  revision: number
  operation: 'create' | 'update' | 'delete' | 'restore' | 'transfer' | 'history'
  originWorkspace?: string
  committed: boolean
  createdAt: string
  createdBy: SharedModuleActor & { displayName?: string }
}

export interface SharedModuleChange {
  kind: 'document' | 'resource' | 'folder'
  type?: string
  identity: string
  operation: 'create' | 'update' | 'delete'
}

export interface SharedModuleDiff {
  commit: SharedModuleCommit
  base?: SharedModuleCommit | null
  changes: SharedModuleChange[]
  entries: Array<SharedModuleChange & { before?: unknown, after?: unknown }>
}

export interface SharedModuleUsageReference {
  source: 'document' | 'configuration'
  documentType?: string
  identity?: string
  displayName?: string
  path?: string
  target: string
  call: string
  conditional?: boolean
}

export interface SharedModuleUsageWorkspace {
  workspace: string
  displayName: string
  connected: boolean
  references: SharedModuleUsageReference[]
}

export interface SharedModuleTransferRequest {
  requestId: string
  expectedChangeSequence: number
  targetFolder?: string
  message?: string
  documents: Array<{ type: string, identity: string, revision: number, exported: boolean }>
  rewrites: Array<{ type: string, identity: string, revision: number, source: string }>
}

export interface SharedModuleTransferResult {
  commit: SharedModuleCommit
  moved: string[]
  rewritten: string[]
  connected: boolean
  dryRun: boolean
}

export class SharedModuleRequestError extends Error {
  public constructor(message: string, public readonly status: number, public readonly code: string | undefined, public readonly details?: Record<string, unknown>) {
    super(message)
  }
}

export class ServiceBackendModulesHttpAdapter {
  public constructor(private readonly _baseURL: string) {}

  public async list(signal?: AbortSignal): Promise<CatalogModule[]> {
    const result = await this._json<{ items: CatalogModule[] }>('', { signal })
    return result.items
  }

  public async listArchived(): Promise<ArchivedCatalogModule[]> {
    const response = await this._request(this._url('?deleted=true'), {}, true)
    if (response.status === 404) {
      return []
    }
    const result = await response.json() as { items: (CatalogModule & { deletedAt?: string })[] }
    return result.items.filter((item): item is ArchivedCatalogModule => typeof item.deletedAt === 'string' && item.deletedAt.length > 0)
  }

  public detail(identity: string, signal?: AbortSignal): Promise<CatalogModuleDetail> {
    return this._json(this._identity(identity), { signal })
  }

  public create(value: Pick<CatalogModule, 'identity' | 'name' | 'description'>, archive: File): Promise<CatalogModuleDetail> {
    const body = new FormData()
    body.set('identity', value.identity)
    body.set('name', value.name)
    body.set('description', value.description)
    body.set('archive', archive)
    return this._json('', { method: 'POST', body })
  }

  public patch(value: Pick<CatalogModule, 'identity' | 'revision' | 'name' | 'description'>, newIdentity?: string): Promise<CatalogModule> {
    return this._json(this._identity(value.identity), {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', 'If-Match': `"${value.revision}"` },
      body: JSON.stringify({ name: value.name, description: value.description, newIdentity }),
    })
  }

  public softDelete(value: Pick<CatalogModule, 'identity' | 'revision'>): Promise<CatalogModule> {
    return this._json(this._identity(value.identity), {
      method: 'DELETE',
      headers: { 'If-Match': `"${value.revision}"` },
    })
  }

  public restore(value: Pick<CatalogModule, 'identity' | 'revision'>): Promise<CatalogModule> {
    return this._json(`${this._identity(value.identity)}/restore`, {
      method: 'POST',
      headers: { 'If-Match': `"${value.revision}"` },
    })
  }

  public publish(identity: string, archive: File): Promise<CatalogModuleVersion> {
    const body = new FormData()
    body.set('archive', archive)
    return this._json(`${this._identity(identity)}/versions`, { method: 'POST', body })
  }

  public archiveURL(reference: ModuleReference): string {
    return this._url(`${this._version(reference)}/archive`)
  }

  public async describeVersion(reference: ModuleReference, signal?: AbortSignal): Promise<CatalogVersionDescriptor | null> {
    const timeout = AbortSignal.timeout(15000)
    const requestSignal = signal ? AbortSignal.any([signal, timeout]) : timeout
    const response = await this._request(this._url(this._version(reference)), { signal: requestSignal }, true)
    return response.status === 404 ? null : response.json() as Promise<CatalogVersionDescriptor>
  }

  public isCompatibleManifest(manifest: ModuleManifest | undefined, reference: ModuleReference): boolean {
    return manifest?.identity === reference.identity && manifest.version === reference.version
      && (manifest.formatVersion === 1 || manifest.formatVersion === 2) && manifest.hostApi === 1
  }

  public async readVersionArchive(reference: ModuleReference, signal?: AbortSignal): Promise<{ manifest: ModuleManifest, hasCss: boolean, files: Record<string, Uint8Array> }> {
    const descriptor = await this._json<CatalogVersionDescriptor>(this._version(reference), { signal })
    if (!this.isCompatibleManifest(descriptor.manifest, reference)) {
      throw new Error('Incompatible module manifest')
    }
    const archive = await (await this._request(this.archiveURL(reference), { signal })).arrayBuffer()
    const hash = await crypto.subtle.digest('SHA-256', archive)
    const sha256 = Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, '0')).join('')
    if (sha256 !== descriptor.sha256 || archive.byteLength !== descriptor.size || archive.byteLength > 15 * 1024 * 1024) {
      throw new Error('Module archive failed integrity validation')
    }
    signal?.throwIfAborted()
    const files = unzipSync(new Uint8Array(archive), {
      filter: entry => ['module.js', 'module.css', 'timeline-presets.json'].includes(entry.name),
    })
    return { manifest: descriptor.manifest, hasCss: descriptor.hasCss, files }
  }

  public async readDeliveryModule(reference: ModuleReference, signal: AbortSignal): Promise<DeliveryModule> {
    const { manifest, hasCss, files } = await this.readVersionArchive(reference, signal)
    const decoder = new TextDecoder('utf-8', { fatal: true })
    if (Boolean(files['module.js']?.length) !== moduleManifestHasCode(manifest) || Boolean(files['module.css']) !== hasCss) {
      throw new Error('Module archive assets disagree with the catalog')
    }
    return {
      manifest,
      ...(files['module.js'] ? { js: decoder.decode(files['module.js']) } : {}),
      ...(manifest.formatVersion === 2
        ? {
            timelinePresets: readTimelinePresetDefinitions(JSON.parse(decoder.decode(files['timeline-presets.json'])), manifest),
          }
        : {}),
      ...(files['module.css'] ? { css: decoder.decode(files['module.css']) } : {}),
    }
  }

  public loader(host: () => Promise<VueModuleHost>): ModuleArtifactLoader {
    return async (reference, signal) => {
      const descriptor = await this._json<CatalogVersionDescriptor>(this._version(reference), { signal })
      const manifest = descriptor.manifest
      if (!this.isCompatibleManifest(manifest, reference)) {
        throw new Error(`Incompatible module manifest for "${reference.identity}@${reference.version}".`)
      }
      const presetPath = descriptor.assets.timelinePresets
      const definitions = manifest.formatVersion === 2
        ? readTimelinePresetDefinitions(presetPath
            ? await (await this._request(this._assetURL(presetPath, reference, 'timeline-presets.json'), { signal })).json()
            : undefined, manifest)
        : undefined
      if (!moduleManifestHasCode(manifest)) {
        return createVueModuleArtifact(undefined, undefined, undefined, manifest, definitions)
      }
      if (!descriptor.assets.js) {
        throw new Error('Module catalog did not provide module.js')
      }
      const js = this._assetURL(descriptor.assets.js, reference, 'module.js')
      const cssURL = descriptor.assets.css && this._assetURL(descriptor.assets.css, reference, 'module.css')
      const [dependencies, css] = await Promise.all([
        host(),
        cssURL ? this._request(cssURL, { signal }).then(response => response.text()) : undefined,
      ])
      signal.throwIfAborted()
      const module = await import(/* @vite-ignore */ js) as VueModuleExports
      signal.throwIfAborted()
      return createVueModuleArtifact(module, dependencies, css, manifest, definitions)
    }
  }

  // --- Shared modules: catalog cards, live state, history, usage ---

  public async catalog(signal?: AbortSignal): Promise<CatalogModuleCard[]> {
    return (await this._json<{ items: CatalogModuleCard[] }>('', { signal })).items
  }

  public createModule(value: Pick<CatalogModule, 'identity' | 'name' | 'description'>): Promise<CatalogModule> {
    return this._jsonBody('', 'POST', value)
  }

  public async state(identity: string, signal?: AbortSignal): Promise<SharedModuleState> {
    return this._json(`${this._identity(identity)}/state`, { signal })
  }

  public saveFolder(identity: string, folder: { identity: string, displayName: string, parentIdentity?: string | null, deleted?: boolean }, current?: { identity: string, revision: number }): Promise<SharedModuleFolder> {
    return current
      ? this._jsonBody(`${this._identity(identity)}/folders/${encodeURIComponent(current.identity)}`, 'PATCH', folder, `"${current.revision}"`)
      : this._jsonBody(`${this._identity(identity)}/folders`, 'POST', folder)
  }

  public createDocument(identity: string, collection: string, body: Record<string, unknown>): Promise<SharedModuleDocument> {
    return this._jsonBody(`${this._identity(identity)}/documents/${encodeURIComponent(collection)}`, 'POST', body)
  }

  public patchDocument(identity: string, collection: string, document: string, revision: number, body: Record<string, unknown>): Promise<SharedModuleDocument> {
    return this._jsonBody(`${this._identity(identity)}/documents/${encodeURIComponent(collection)}/${encodeURIComponent(document)}`, 'PATCH', body, `"${revision}"`)
  }

  public saveResource(identity: string, resource: Omit<SharedModuleResource, 'revision'>, revision?: number): Promise<SharedModuleResource> {
    const { id, ...body } = resource
    return this._jsonBody(`${this._identity(identity)}/resources/${encodeURIComponent(id)}`, 'PUT', body, revision ? `"${revision}"` : undefined)
  }

  public deleteResource(identity: string, id: string, revision: number): Promise<SharedModuleResource> {
    return this._json(`${this._identity(identity)}/resources/${encodeURIComponent(id)}`, { method: 'DELETE', headers: { 'If-Match': `"${revision}"` } })
  }

  public uploadArtifact(identity: string, archive: File): Promise<SharedModuleArtifact & { created: boolean }> {
    const body = new FormData()
    body.set('archive', archive)
    return this._json(`${this._identity(identity)}/artifacts`, { method: 'POST', body })
  }

  /** Names the current state as a commit; subscribers already see it. */
  public commit(identity: string, changeSequence: number, message: string): Promise<SharedModuleCommit & { created: boolean }> {
    return this._jsonBody(`${this._identity(identity)}/commits`, 'POST', { message }, `"module:${changeSequence}"`)
  }

  public async commits(identity: string, signal?: AbortSignal): Promise<{ items: SharedModuleCommit[], total: number }> {
    return this._json(`${this._identity(identity)}/commits?limit=200`, { signal })
  }

  public commitDiff(identity: string, commit: string, signal?: AbortSignal): Promise<SharedModuleDiff> {
    return this._json(`${this._identity(identity)}/commits/${encodeURIComponent(commit)}/diff`, { signal })
  }

  public restoreCommit(identity: string, commit: string, changeSequence: number): Promise<SharedModuleCommit> {
    return this._json(`${this._identity(identity)}/commits/${encodeURIComponent(commit)}/restore`, { method: 'POST', headers: { 'If-Match': `"module:${changeSequence}"` } })
  }

  /** Module history newest first; after/upTo select the changes of one commit or the uncommitted tail. */
  public revisions(identity: string, filter: { after?: number, upTo?: number, kind?: string, type?: string, entity?: string, limit?: number, offset?: number } = {}, signal?: AbortSignal): Promise<{ items: SharedModuleRevision[], total: number }> {
    const query = new URLSearchParams({ limit: String(filter.limit ?? 200) })
    for (const key of ['after', 'upTo', 'kind', 'type', 'entity', 'offset'] as const) {
      if (filter[key] !== undefined && filter[key] !== '') {
        query.set(key, String(filter[key]))
      }
    }
    return this._json(`${this._identity(identity)}/revisions?${query}`, { signal })
  }

  public restoreRevision(identity: string, revision: string, changeSequence: number): Promise<{ revision: SharedModuleRevision }> {
    return this._json(`${this._identity(identity)}/revisions/${encodeURIComponent(revision)}/restore`, { method: 'POST', headers: { 'If-Match': `"module:${changeSequence}"` } })
  }

  public async usage(identity: string, filters: { workspace?: string, target?: string } = {}, signal?: AbortSignal): Promise<{ items: SharedModuleUsageWorkspace[], total: number }> {
    const query = new URLSearchParams({ limit: '200' })
    if (filters.workspace) {
      query.set('workspace', filters.workspace)
    }
    if (filters.target) {
      query.set('target', filters.target)
    }
    const items: SharedModuleUsageWorkspace[] = []
    let total: number
    do {
      const page = await this._json<{ items: SharedModuleUsageWorkspace[], total: number }>(`${this._identity(identity)}/usage?${query}`, { signal })
      total = page.total
      if (!page.items.length) {
        break
      }
      items.push(...page.items)
      query.set('offset', String(items.length))
    } while (items.length < total)
    return { items, total }
  }

  // --- Workspace links (X-Endge-Workspace) ---

  public async workspaceUsage(workspace: string, identity: string, signal?: AbortSignal): Promise<SharedModuleUsageReference[]> {
    const response = await this._request(this._workspaceURL(`/${encodeURIComponent(identity)}/usage`), { signal, headers: { 'X-Endge-Workspace': workspace } })
    return ((await response.json()) as { items: SharedModuleUsageReference[] }).items
  }

  public async setLink(workspace: string, identity: string, connected: boolean, workspaceRevision: number): Promise<{ changed: boolean, workspaceRevision: number }> {
    const response = await this._request(this._workspaceURL(`/${encodeURIComponent(identity)}`), {
      method: connected ? 'PUT' : 'DELETE',
      headers: { 'X-Endge-Workspace': workspace, 'If-Match': `"${workspaceRevision}"` },
    })
    return response.json()
  }

  public async transfer(workspace: string, identity: string, request: SharedModuleTransferRequest, dryRun: boolean): Promise<SharedModuleTransferResult> {
    const response = await this._request(this._workspaceURL(`/${encodeURIComponent(identity)}/transfers${dryRun ? '/plan' : ''}`), {
      method: 'POST',
      headers: { 'X-Endge-Workspace': workspace, 'Content-Type': 'application/json' },
      body: JSON.stringify(request),
    })
    return response.json()
  }

  public async readSharedArtifactFile(workspace: string, module: string, artifactId: string, file: 'module.js' | 'module.css', signal?: AbortSignal): Promise<string> {
    const response = await this._request(this._workspaceURL(`/${encodeURIComponent(module)}/artifacts/${encodeURIComponent(artifactId)}/assets/${file}`), { signal, headers: { 'X-Endge-Workspace': workspace } })
    return response.text()
  }

  private _workspaceURL(path: string): string {
    return `${this._baseURL.replace(/\/$/, '')}/api/v1/workspace-modules${path}`
  }

  private async _jsonBody<T>(path: string, method: string, body: unknown, ifMatch?: string): Promise<T> {
    return this._json(path, {
      method,
      headers: { 'Content-Type': 'application/json', ...(ifMatch ? { 'If-Match': ifMatch } : {}) },
      body: JSON.stringify(body),
    })
  }

  private _assetURL(path: string, reference: ModuleReference, filename: string): string {
    const expected = new URL(this._url(`${this._version(reference)}/assets/${filename}`))
    const resolve = new URL(path, expected.origin)
    if (resolve.origin !== location.origin || resolve.origin !== expected.origin
      || decodeURIComponent(resolve.pathname) !== decodeURIComponent(expected.pathname) || resolve.search || resolve.hash) {
      throw new Error(`The module asset must use the Configurator origin and catalog path: ${filename}.`)
    }
    return resolve.href
  }

  private _identity(identity: string): string {
    return `/${encodeURIComponent(identity)}`
  }

  private _version(reference: ModuleReference): string {
    return `${this._identity(reference.identity)}/versions/${encodeURIComponent(reference.version)}`
  }

  private _url(path: string): string {
    return `${this._baseURL.replace(/\/$/, '')}/api/v1/modules${path}`
  }

  private async _json<T>(path: string, init: RequestInit): Promise<T> {
    const response = await this._request(this._url(path), init)
    return response.json() as Promise<T>
  }

  private async _request(url: string, init: RequestInit, allowNotFound = false): Promise<Response> {
    const response = await fetch(url, { ...init, credentials: 'include', cache: 'no-store' })
    if (!response.ok && !(allowNotFound && response.status === 404)) {
      const error = await response.json().catch(() => null)
      throw new SharedModuleRequestError(error?.error?.message ?? error?.message ?? `Module catalog request failed (${response.status}).`, response.status, error?.code, error?.details)
    }
    return response
  }
}
