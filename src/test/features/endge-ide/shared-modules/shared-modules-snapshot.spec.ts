import { afterEach, describe, expect, it, vi } from 'vitest'
import { ServiceBackendDomainHttp_Adapter } from '@/features/endge-ide/adapters/backend/ServiceBackendDomainHttp_Adapter'
import { ServiceBackendModulesHttpAdapter } from '@/features/endge-ide/adapters/backend/ServiceBackendModulesHttp_Adapter'

const KEYS = ['facets', 'facet-documents', 'folders', 'types', 'queries', 'data-views', 'compositions', 'simulations', 'stores', 'streams', 'updates', 'mocks', 'components', 'actions', 'filters', 'converters', 'computations', 'vocabs', 'i18n-bundles', 'auth-profiles', 'navigations', 'styles', 'configurations']

function snapshot(modules: unknown): Record<string, unknown> {
  return {
    kind: 'workspace-snapshot',
    schemaVersion: 10,
    workspace: { identity: 'workspace-a', displayName: 'A', startupCompositionIdentity: null, dataMode: 'development', configuration: {}, state: { id: 'w', generation: 'g', headSequence: 1, revision: 2 } },
    installedIntegrations: [],
    documents: Object.fromEntries(KEYS.map(key => [key, []])),
    modules,
  }
}

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('общие модули в live domain', () => {
  it('принимает modules[] с теми же DTO документов и отклоняет повреждённый ответ', async () => {
    const valid = [{ identity: 'vocabs-service', name: 'V', archived: false, commit: { id: 'c', sequence: 1, createdAt: '' }, folders: [], resources: [], documents: { types: [{ identity: 'Airport', exported: true, state: { id: 'a', revision: 1 } }] } }]
    vi.stubGlobal('fetch', vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify(snapshot(valid)), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify(snapshot([{ identity: 'broken', documents: { types: [{ identity: 'x' }] } }])), { status: 200 })))
    const service = new ServiceBackendDomainHttp_Adapter('https://backend.test', vi.fn())
    await expect(service.loadWorkspace({ workspaceIdentity: 'workspace-a' })).resolves.toMatchObject({ modules: valid })
    await expect(service.loadWorkspace({ workspaceIdentity: 'workspace-a' })).rejects.toBeTruthy()
  })

  it('отправляет подключение с ревизией Workspace, коммит и откат ревизии с ETag модуля', async () => {
    const fetchMock = vi.fn().mockImplementation(() => Promise.resolve(new Response(JSON.stringify({ changed: true, workspaceRevision: 3 }), { status: 200 })))
    vi.stubGlobal('fetch', fetchMock)
    const transport = new ServiceBackendModulesHttpAdapter('https://backend.test/')
    await transport.setLink('workspace-a', 'slot-ui', true, 2)
    expect(fetchMock).toHaveBeenLastCalledWith('https://backend.test/api/v1/workspace-modules/slot-ui', expect.objectContaining({
      method: 'PUT',
      credentials: 'include',
      headers: { 'X-Endge-Workspace': 'workspace-a', 'If-Match': '"2"' },
    }))
    await transport.commit('slot-ui', 7, 'msg')
    expect(fetchMock).toHaveBeenLastCalledWith('https://backend.test/api/v1/modules/slot-ui/commits', expect.objectContaining({
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'If-Match': '"module:7"' },
      body: JSON.stringify({ message: 'msg' }),
    }))
    await transport.restoreRevision('slot-ui', 'rev-1', 8)
    expect(fetchMock).toHaveBeenLastCalledWith('https://backend.test/api/v1/modules/slot-ui/revisions/rev-1/restore', expect.objectContaining({
      method: 'POST',
      headers: { 'If-Match': '"module:8"' },
    }))
    await transport.revisions('slot-ui', { after: 3, upTo: 5 })
    expect(fetchMock).toHaveBeenLastCalledWith('https://backend.test/api/v1/modules/slot-ui/revisions?limit=200&after=3&upTo=5', expect.anything())
  })

  it('передаёт код ошибки Backend для отображения конфликта', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({ code: 'module_revision_conflict', message: 'changed' }), { status: 409 })))
    const transport = new ServiceBackendModulesHttpAdapter('https://backend.test')
    await expect(transport.patchDocument('slot-ui', 'types', 'Station', 1, {})).rejects.toMatchObject({ status: 409, code: 'module_revision_conflict' })
  })
})
