import type {
  ResourceType,
  ResourceUsageRequest,
  ResourceUsageResponse,
  ResourceUsageResult,
  UsageDocument,
  UsageLocation,
  UsageSource,
} from './resource-usage.types'

import { ComponentType, Endge, FilterType } from '@endge/core'
import { EndgeIDE } from '@/features/endge-ide/EndgeIDE'
import { usageDocumentKey } from './resource-usage.types'

export interface ResourceUsageTarget {
  type: ResourceType
  identity: string
  label: string
  source: string
  active: boolean
}

export type ResourceUsageState
  = | { status: 'pending' }
    | { status: 'ready', result: ResourceUsageResult }
    | { status: 'error' }

// This session belongs to the mounted dependency panel. A worker never outlives its panel.
export class ResourceUsageSession {
  private _worker: Worker | undefined
  private _timer: ReturnType<typeof setTimeout> | undefined
  private _request = 0
  private _revision = 0
  private readonly _snapshots = new Map<string, UsageSource>()
  private readonly _sent = new Map<string, number>()
  private readonly _dictionaryText = new WeakMap<object, string>()
  private readonly _cleanups: (() => void)[]

  public constructor(
    private readonly _target: () => ResourceUsageTarget,
    private readonly _publish: (state: ResourceUsageState) => void,
  ) {
    this._cleanups = [
      Endge.domain.subscribe(() => this.refresh()),
      Endge.program.subscribe(() => this.refresh()),
      Endge.i18n.subscribe(() => this.refresh()),
    ]
    this.refresh(0)
  }

  public refresh(delay = 180): void {
    const request = ++this._request
    this._publish({ status: 'pending' })
    if (this._worker) {
      this._post(this._worker, { kind: 'cancel', id: request })
    }
    clearTimeout(this._timer)
    this._timer = setTimeout(() => this._start(request), delay)
  }

  public openDocument(document: UsageDocument): void {
    EndgeIDE.tabs.openDocument(document.identity, documentType(document.type))
  }

  public open(location: UsageLocation): void {
    const current = this._snapshot(location.document)
    if (current?.revision !== location.revision) {
      this.refresh(0)
      return
    }
    EndgeIDE.tabs.openDocument(location.document.identity, documentType(location.document.type), { sourceOffset: location.offset })
  }

  public dispose(): void {
    ++this._request
    clearTimeout(this._timer)
    for (const cleanup of this._cleanups) {
      cleanup()
    }
    this._worker?.terminate()
    this._worker = undefined
    this._snapshots.clear()
    this._sent.clear()
  }

  private _start(id: number): void {
    try {
      const worker = this._worker ?? this._createWorker()
      const target = this._target()
      this._post(worker, {
        kind: 'analyze',
        id,
        input: {
          target: { ...target, revision: this._remember(target) },
          compositions: Endge.domain.getCompositions().filter(item => !item.deletedAt).map(item => item.identity),
          componentTags: Endge.program.getComponentTags(),
          context: Endge.mode === 'debugger' ? undefined : Endge.source.currentSourceContext() ?? undefined,
          fallbackLocale: Endge.i18n.fallbackLocale,
        },
      })
    }
    catch {
      this._fail()
    }
  }

  private _createWorker(): Worker {
    const worker = new Worker(new URL('./resource-usage.worker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = (event: MessageEvent<ResourceUsageResponse>) => {
      if (event.data.id !== this._request) {
        return
      }
      switch (event.data.kind) {
        case 'read': {
          const sources: UsageSource[] = []
          const omitted: UsageDocument[] = []
          try {
            for (const document of event.data.documents) {
              const snapshot = this._snapshot(document)
              const key = usageDocumentKey(document)
              if (!snapshot) {
                this._sent.delete(key)
                omitted.push(document)
              }
              else if (this._sent.get(key) !== snapshot.revision) {
                sources.push(snapshot)
              }
            }
            this._post(worker, { kind: 'sources', id: event.data.id, sources, omitted })
            for (const source of sources) {
              this._sent.set(usageDocumentKey(source), source.revision)
            }
          }
          catch {
            this._fail()
          }
          break
        }
        case 'result':
          this._publish({ status: 'ready', result: event.data.result })
          break
        case 'error':
          this._fail()
          break
      }
    }
    worker.onerror = () => this._fail()
    worker.onmessageerror = () => this._fail()
    this._worker = worker
    return worker
  }

  private _post(worker: Worker, message: ResourceUsageRequest): void {
    worker.postMessage(message)
  }

  private _fail(): void {
    this._worker?.terminate()
    this._worker = undefined
    this._sent.clear()
    this._publish({ status: 'error' })
  }

  private _snapshot(document: UsageDocument): UsageSource | undefined {
    const target = this._target()
    if (document.type === target.type && document.identity === target.identity) {
      const revision = this._remember(target)
      return { type: target.type, identity: target.identity, source: target.source, label: target.label, active: target.active, revision }
    }
    const persisted = {
      'composition': () => Endge.domain.getComposition(document.identity),
      'component-sfc': () => Endge.domain.getComponentSFC(document.identity),
      'default-filter': () => Endge.domain.getFilter(document.identity),
      'style': () => Endge.domain.getStyle(document.identity),
      'i18n-bundles': () => Endge.domain.getI18nBundle(document.identity),
    }[document.type]()
    if (!persisted || persisted.deletedAt) {
      this._snapshots.delete(usageDocumentKey(document))
      return
    }
    const draft = EndgeIDE.tabs.getOpenSourceDocument(document.identity, documentType(document.type))
    let source = draft
    if (source === undefined) {
      if ('source' in persisted) {
        source = persisted.source
      }
      else if ('locales' in persisted) {
        const locales = persisted.locales
        source = this._dictionaryText.get(locales)
        if (source === undefined) {
          source = JSON.stringify(locales)
          this._dictionaryText.set(locales, source)
        }
      }
    }
    const snapshot = {
      ...document,
      label: persisted.displayName || persisted.name || document.identity,
      source: source ?? '',
      active: persisted.active !== false,
    }
    return { ...snapshot, revision: this._remember(snapshot) }
  }

  private _remember(source: Omit<UsageSource, 'revision'>): number {
    const key = usageDocumentKey(source)
    const previous = this._snapshots.get(key)
    if (previous?.source === source.source && previous.active === source.active && previous.label === source.label) {
      return previous.revision
    }
    const revision = ++this._revision
    this._snapshots.set(key, { ...source, revision })
    return revision
  }
}

function documentType(type: UsageDocument['type']) {
  if (type === 'component-sfc') {
    return ComponentType.SFC
  }
  if (type === 'default-filter') {
    return FilterType.DefaultFilter
  }
  return type
}
