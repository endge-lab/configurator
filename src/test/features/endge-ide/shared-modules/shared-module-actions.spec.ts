import type { EndgeLiveDomainDocument, EndgeLiveDomainSnapshot } from '@endge/core'
import { Endge } from '@endge/core'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { buildTransferPlan, transferRequest } from '@/features/endge-ide/services/shared-modules/shared-module-actions'

function doc(identity: string, source?: string): EndgeLiveDomainDocument {
  return { identity, displayName: identity, ...(source ? { source, sourceVersion: 1 } : {}), state: { id: `${identity}-id`, revision: 3 } }
}

function useSnapshot(documents: Partial<EndgeLiveDomainSnapshot['documents']>): void {
  vi.spyOn(Endge.domainRepository, 'getLoadedSnapshot').mockReturnValue({ documents, workspace: { state: { revision: 5 } } } as unknown as EndgeLiveDomainSnapshot)
}

afterEach(() => {
  vi.restoreAllMocks()
  Endge.domain.sharedModules.clear()
})

describe('план «Вынести в модуль»', () => {
  it('переключает ссылки по AST и требует решение для локальных зависимостей', () => {
    useSnapshot({
      'types': [doc('Station', 'defineType({ rule: field(Rule) })'), doc('Rule', 'defineType({ code: field(\'String\') })')],
      'compositions': [doc('board', 'defineComposition({ runtimes: { list: query(\'stations\') }, meta: { note: "type(\'Station\')" } })'), doc('uses-type', 'defineComposition({ props: { s: field(type(\'Station\')) }, runtimes: {} })')],
      'queries': [doc('stations', 'defineQuery({ auth: { profile: \'main\' } })')],
      'auth-profiles': [doc('main')],
    })
    const plan = buildTransferPlan('slot-ui', [{ collection: 'types', identity: 'Station' }, { collection: 'queries', identity: 'stations' }])
    expect(plan.documents.map(item => item.identity)).toEqual(['Station', 'stations'])
    expect(plan.requiredDependencies).toEqual([{ collection: 'types', identity: 'Rule', from: 'types:Station' }])
    expect(plan.workspaceBound).toEqual([{ collection: 'auth-profiles', identity: 'main', from: 'queries:stations' }])
    const board = plan.rewrites.find(item => item.identity === 'board')!
    expect(board.source).toContain('query(\'slot-ui:stations\')')
    expect(board.source).toContain('note: "type(\'Station\')"')
    expect(plan.rewrites.find(item => item.identity === 'uses-type')?.source).toContain('type(\'slot-ui:Station\')')
    const request = transferRequest(plan, 9, { exported: true, targetFolder: 'stations', requestId: '00000000-0000-4000-8000-000000000001' })
    expect(request).toMatchObject({ expectedChangeSequence: 9, targetFolder: 'stations', documents: [{ type: 'types', identity: 'Station', revision: 3, exported: true }, { type: 'queries', identity: 'stations', revision: 3, exported: true }] })
  })

  it('отклоняет виды, которые принадлежат рабочему пространству, и конфликт имени', () => {
    useSnapshot({ 'auth-profiles': [doc('main')], 'types': [doc('Station', 'defineType({})')] })
    Endge.domain.sharedModules.replace([{ identity: 'slot-ui', name: 'Slot', archived: false, commit: null, folders: [], resources: [], documents: { types: [doc('Station')] } }])
    const plan = buildTransferPlan('slot-ui', [{ collection: 'auth-profiles', identity: 'main' }, { collection: 'types', identity: 'Station' }])
    expect(plan.conflicts).toHaveLength(2)
  })
})
