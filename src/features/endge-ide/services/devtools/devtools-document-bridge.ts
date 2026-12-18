import type { DiagnosticsEntityRef } from '@endge/core'

import { toast } from 'vue-sonner'

// Узкий вход для Endge DevTools: открыть известный документ без зависимости от пакета devtools.
// Контракт совпадает с `@endge/devtools` EDITOR_PROTOCOL 3 (`editor:open-document`, `editor:hello`); версия панели на него не влияет.
const CHANNEL = 'endge-devtools'
const PROTOCOL = 3
const MAX_TEXT = 4_096

export const DEVTOOLS_OPEN_QUERY = {
  type: 'endge-open-type',
  identity: 'endge-open-identity',
  backend: 'endge-backend',
  workspace: 'endge-workspace',
  facets: 'endge-facets',
} as const

export interface DevtoolsDocumentRequest {
  entityType: string
  identity: string
  backendURL: string
  workspaceIdentity: string
  facets: Record<string, string>
}

export interface DevtoolsDocumentBridgeOptions {
  backendURL: string
  workspaceIdentity: string
  currentFacets: () => Readonly<Record<string, string>>
  open: (reference: DiagnosticsEntityRef) => boolean
}

/**
 * Workspace из ссылки Endge DevTools: Configurator открывается в workspace приложения,
 * а не в последнем выбранном. Только для ссылки того же backend.
 */
export function readLinkedWorkspace(backendURL: string): string | null {
  const params = new URL(window.location.href).searchParams
  const workspace = params.get(DEVTOOLS_OPEN_QUERY.workspace)?.trim()
  const backend = params.get(DEVTOOLS_OPEN_QUERY.backend)
  if (!workspace || !backend || !params.has(DEVTOOLS_OPEN_QUERY.identity)) {
    return null
  }
  return normalizeURL(backend) === normalizeURL(backendURL) ? workspace : null
}

/**
 * Открывает документ из query-параметров и принимает запросы расширения в этой вкладке.
 * Возвращает функцию отключения слушателя.
 */
export function startDevtoolsDocumentBridge(options: DevtoolsDocumentBridgeOptions): VoidFunction {
  const fromQuery = takeQueryRequest()
  if (fromQuery) {
    openRequest(fromQuery, options)
  }

  const onMessage = (event: MessageEvent): void => {
    if (event.source !== window || event.origin !== window.location.origin) {
      return
    }
    const request = readEditorCommand(event.data)
    if (request) {
      openRequest(request, options)
    }
  }
  window.addEventListener('message', onMessage)
  window.postMessage({
    channel: CHANNEL,
    protocol: PROTOCOL,
    direction: 'to-extension',
    sessionId: `configurator-${Math.random().toString(36).slice(2, 10)}`,
    type: 'editor:hello',
    payload: { backendURL: options.backendURL, workspaceIdentity: options.workspaceIdentity },
  }, window.location.origin)

  return () => window.removeEventListener('message', onMessage)
}

function openRequest(request: DevtoolsDocumentRequest, options: DevtoolsDocumentBridgeOptions): void {
  if (normalizeURL(request.backendURL) !== normalizeURL(options.backendURL)) {
    toast.warning('Документ из Endge DevTools не открыт', {
      description: `Приложение работает с backend ${request.backendURL}, а Configurator — с ${options.backendURL}.`,
    })
    return
  }
  if (request.workspaceIdentity !== options.workspaceIdentity) {
    toast.warning('Документ из Endge DevTools не открыт', {
      description: `Приложение работает в workspace "${request.workspaceIdentity}", а Configurator — в "${options.workspaceIdentity}".`,
    })
    return
  }
  // Configurator открывает authoring-документ целиком; фасетный контекст приложения только сообщается.
  const opened = options.open({ entityType: request.entityType, id: request.identity, identity: request.identity })
  const current = options.currentFacets()
  const differs = Object.entries(request.facets).some(([facet, selection]) => current[facet] !== selection)
  if (opened && differs) {
    toast.info('Фасеты приложения отличаются от Configurator', {
      description: Object.entries(request.facets).map(([facet, selection]) => `${facet}: ${selection}`).join(', '),
    })
  }
}

function takeQueryRequest(): DevtoolsDocumentRequest | null {
  const url = new URL(window.location.href)
  const params = url.searchParams
  if (!params.has(DEVTOOLS_OPEN_QUERY.type) && !params.has(DEVTOOLS_OPEN_QUERY.identity)) {
    return null
  }
  const request = {
    entityType: params.get(DEVTOOLS_OPEN_QUERY.type) ?? '',
    identity: params.get(DEVTOOLS_OPEN_QUERY.identity) ?? '',
    backendURL: params.get(DEVTOOLS_OPEN_QUERY.backend) ?? '',
    workspaceIdentity: params.get(DEVTOOLS_OPEN_QUERY.workspace) ?? '',
    facets: parseFacets(params.get(DEVTOOLS_OPEN_QUERY.facets)),
  }
  for (const key of Object.values(DEVTOOLS_OPEN_QUERY)) {
    params.delete(key)
  }
  window.history.replaceState(window.history.state, '', url.href)
  if (!isRequest(request)) {
    toast.warning('Ссылка Endge DevTools неполная', { description: 'Нужны тип, identity, backend и workspace документа.' })
    return null
  }
  return request
}

function readEditorCommand(value: unknown): DevtoolsDocumentRequest | null {
  if (!isRecord(value)
    || value.channel !== CHANNEL
    || value.protocol !== PROTOCOL
    || value.direction !== 'to-editor'
    || value.type !== 'editor:open-document') {
    return null
  }
  return isRequest(value.payload) ? value.payload : null
}

function isRequest(value: unknown): value is DevtoolsDocumentRequest {
  return isRecord(value)
    && isText(value.entityType)
    && isText(value.identity)
    && isText(value.backendURL)
    && /^https?:\/\//.test(value.backendURL)
    && isText(value.workspaceIdentity)
    && isRecord(value.facets)
    && Object.values(value.facets).every(isText)
}

function parseFacets(raw: string | null): Record<string, string> {
  if (!raw) {
    return {}
  }
  try {
    const parsed: unknown = JSON.parse(raw)
    return isRecord(parsed) && Object.values(parsed).every(isText) ? parsed as Record<string, string> : {}
  }
  catch {
    return {}
  }
}

function normalizeURL(value: string): string {
  return value.trim().replace(/\/+$/, '')
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isText(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0 && value.length <= MAX_TEXT
}
