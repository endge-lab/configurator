import { describe, expect, it, vi } from 'vitest'

import { EndgeIDE } from '@/features/endge-ide/EndgeIDE'

const harness = vi.hoisted(() => {
  const debugReleases: Array<ReturnType<typeof vi.fn>> = []
  const snapshotReleases: Array<ReturnType<typeof vi.fn>> = []
  const method = () => vi.fn()
  const modules = {
    moduleCatalog: { reset: method() },
    uiEditor: { reset: method() },
    runtimeInspection: { init: method(), reset: method() },
    workspace: { reset: method() },
    uiState: { init: method(), reset: method() },
    buildProfiles: { reset: method() },
    demonstration: {
      init: method(),
      reset: method(),
    },
    domainDrag: { reset: method() },
    modals: {
      init: method(),
      reset: method(),
      openCreateDocument: method(),
    },
    tabs: {
      init: method(),
      reset: method(),
      save: method(),
      closeActiveTabFromHotkey: method(),
      setSaveHandler: method(),
      setCloseTabHandler: method(),
      setCreateDocumentHandler: method(),
      setRunRuntimeHandler: method(),
      setReturnToDomainHandler: method(),
      documentEditorModel: { value: null },
    },
    widgets: {
      init: method(),
      reset: method(),
    },
    hotkeys: {
      init: method(),
      reset: method(),
      setSaveHandler: method(),
      setCloseTabHandler: method(),
      setCreateDocumentHandler: method(),
      setRunRuntimeHandler: method(),
      setReturnToDomainHandler: method(),
    },
    runtimePreview: {
      init: method(),
      reset: method(),
      canLaunchEditor: method(),
      launchEditor: method(),
      returnToDomain: method(),
    },
    problems: {
      init: method(),
      reset: method(),
      returnToDomain: method(),
    },
    sourceEditorDialogs: { reset: method() },
    authProfileEditors: { reset: method() },
    integrations: { init: method().mockResolvedValue(undefined), reset: method().mockResolvedValue(undefined) },
    documentImport: { reset: method() },
    graphqlSchema: { reset: method() },
    busy: { state: {}, run: <T>(operation: Promise<T>) => operation, reset: method() },
    agentTableActions: { reset: method() },
  }
  return {
    modules,
    debugReleases,
    snapshotReleases,
    debugAcquire: vi.fn(() => {
      const release = vi.fn()
      debugReleases.push(release)
      return { release }
    }),
    snapshotAcquire: vi.fn(() => {
      const release = vi.fn()
      snapshotReleases.push(release)
      return { release }
    }),
  }
})

vi.mock('@raphy-js/raph', () => ({
  Raph: { debug: { acquire: harness.debugAcquire } },
}))

vi.mock('@endge/core', () => ({
  Endge: {
    runtime: { acquireDestroyedHostSnapshots: harness.snapshotAcquire },
  },
}))

vi.mock('@/features/endge-ide/config/endge-ide-debug-flags', () => ({
  isIDEWidgetsDisabled: () => false,
}))

vi.mock('@/features/endge-ide/config/modules.config', () => ({
  createEndgeIDEModules: () => harness.modules,
}))

describe('аренды снимков runtime EndgeIDE', () => {
  it('владеет одной арендой снимков на активную сессию IDE и освобождает её при reset', async () => {
    EndgeIDE.setup({} as any)

    await Promise.all([EndgeIDE.init(), EndgeIDE.init()])

    expect(harness.snapshotAcquire).toHaveBeenCalledWith(50)
    expect(harness.snapshotAcquire).toHaveBeenCalledTimes(1)

    await EndgeIDE.reset()
    expect(harness.snapshotReleases[0]).toHaveBeenCalledTimes(1)

    await EndgeIDE.init()
    expect(harness.snapshotAcquire).toHaveBeenCalledTimes(2)
    await EndgeIDE.reset()
    expect(harness.snapshotReleases[1]).toHaveBeenCalledTimes(1)
  })

  it('освобождает аренду снимков при ошибке инициализации IDE', async () => {
    const leaseIndex = harness.snapshotReleases.length
    harness.modules.integrations.init.mockRejectedValueOnce(new Error('integration init failed'))

    await expect(EndgeIDE.init()).rejects.toThrow('integration init failed')

    expect(harness.snapshotReleases[leaseIndex]).toHaveBeenCalledTimes(1)
  })
})
