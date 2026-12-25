import type { VueModuleHost } from '@endge/ui-vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ServiceBackendModulesHttpAdapter } from '@/features/endge-ide/adapters/backend/ServiceBackendModulesHttp_Adapter'

const base = 'http://localhost:4298/endge-backend'
const catalog = `${base}/api/v1/modules`

afterEach(() => vi.unstubAllGlobals())

describe('global module catalog transport', () => {
  it('changes identity against the previous address with the current revision', async () => {
    const request = vi.fn().mockResolvedValue(Response.json({ identity: 'new-id' }))
    vi.stubGlobal('fetch', request)
    const adapter = new ServiceBackendModulesHttpAdapter(base)
    await adapter.patch({ identity: 'old-id', name: 'Directory', description: '', revision: 3 }, 'new-id')
    expect(request.mock.calls[0]?.[0]).toBe(`${catalog}/old-id`)
    const patch = request.mock.calls[0]?.[1] as RequestInit
    expect(patch.headers).toMatchObject({ 'If-Match': '"3"' })
    expect(JSON.parse(String(patch.body))).toEqual({ newIdentity: 'new-id', name: 'Directory', description: '' })
  })

  it('uses the user session for an unscoped multipart upload and a revision-aware patch', async () => {
    const request = vi.fn().mockImplementation(() => Promise.resolve(Response.json({ id: 'm1' })))
    vi.stubGlobal('fetch', request)
    const adapter = new ServiceBackendModulesHttpAdapter(base)
    const file = new File(['archive'], 'test.zip')
    await adapter.create({ identity: 'example', name: 'Example', description: 'Description' }, file)
    await adapter.publish('example', file)
    await adapter.patch({ identity: 'example', name: 'Renamed', description: '', revision: 4 })

    const upload = request.mock.calls[0]?.[1] as RequestInit
    expect(request.mock.calls[0]?.[0]).toBe(catalog)
    expect(upload).toMatchObject({ method: 'POST', credentials: 'include' })
    expect(upload.headers).toBeUndefined()
    expect((upload.body as FormData).get('identity')).toBe('example')
    expect((upload.body as FormData).get('archive')).toBe(file)
    expect(request.mock.calls[1]?.[0]).toBe(`${catalog}/example/versions`)
    expect(request.mock.calls[2]).toEqual([`${catalog}/example`, expect.objectContaining({
      method: 'PATCH',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', 'If-Match': '"4"' },
    })])
  })

  it('rejects another version or origin before importing the JavaScript', async () => {
    const reference = { identity: 'example', version: '1.0.0' }
    const manifest = { ...reference, formatVersion: 1, hostApi: 1 }
    const adapter = new ServiceBackendModulesHttpAdapter(base)
    const request = vi.fn()
      .mockResolvedValueOnce(Response.json({ manifest: { ...manifest, version: '2.0.0' } }))
      .mockResolvedValueOnce(Response.json({ manifest, assets: { js: 'https://other.test/module.js' } }))
    vi.stubGlobal('location', new URL(base))
    vi.stubGlobal('fetch', request)
    const host = vi.fn<() => Promise<VueModuleHost>>()
    const loader = adapter.loader(host)
    const signal = new AbortController().signal
    await expect(loader(reference, signal)).rejects.toThrow('Incompatible module manifest')
    await expect(loader(reference, signal)).rejects.toThrow('use the Configurator origin')
    expect(host).not.toHaveBeenCalled()
    expect(request.mock.calls[0]).toEqual([`${catalog}/example/versions/1.0.0`, expect.objectContaining({ credentials: 'include', signal })])
  })
})
