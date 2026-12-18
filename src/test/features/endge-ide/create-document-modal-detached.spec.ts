// @vitest-environment jsdom

import type { App } from 'vue'

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp, h, nextTick, ref } from 'vue'

const mocks = vi.hoisted(() => ({
  session: { state: { status: 'authenticated', session: { platformAdmin: true, workspaces: [] } } as any },
  createWorkspace: vi.fn(async () => true),
  createDocumentContext: null as any,
}))

vi.mock('@/app/Configurator', () => ({
  Configurator: {
    session: mocks.session,
    createWorkspace: mocks.createWorkspace,
  },
}))

vi.mock('@/features/endge-ide/EndgeIDE', async () => {
  const { ref } = await import('vue')
  mocks.createDocumentContext = ref(null)
  return {
    EndgeIDE: {
      modals: { createDocumentContext: mocks.createDocumentContext },
      tabs: { openDocument: vi.fn() },
    },
  }
})

vi.mock('@endge/ui-vue', () => ({
  useDomainStore: () => ({ folders: [], pageTemplates: [] }),
}))

vi.mock('vue-sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() },
}))

async function flush(): Promise<void> {
  for (let i = 0; i < 5; i++) {
    await nextTick()
    await new Promise(resolve => setTimeout(resolve, 0))
  }
}

function setInput(id: string, value: string): void {
  const input = document.getElementById(id) as HTMLInputElement | null
  expect(input, `#${id}`).not.toBeNull()
  input!.value = value
  input!.dispatchEvent(new Event('input', { bubbles: true }))
}

describe('создание Workspace в detached-состоянии', () => {
  let app: App | null = null

  beforeEach(() => {
    mocks.createWorkspace.mockClear()
    mocks.session.state = { status: 'authenticated', session: { platformAdmin: true, workspaces: [] } }
  })

  afterEach(() => {
    app?.unmount()
    app = null
    document.body.innerHTML = ''
  })

  // EndgeDetachedApp монтирует окно через v-if уже открытым: начальная
  // инициализация должна применить фиксированный выбор Workspace без смены open.
  async function mountOpenedModal(): Promise<void> {
    const { i18n } = await import('@/i18n/index')
    const { default: CreateDocumentModal } = await import('@/features/endge-ide/ui/modals/CreateDocument_Modal.vue')
    mocks.createDocumentContext.value = { documentType: 'workspace' }
    const open = ref(true)
    const host = document.createElement('div')
    document.body.appendChild(host)
    app = createApp({
      render: () => h(CreateDocumentModal, {
        'open': open.value,
        'onUpdate:open': (value: boolean) => { open.value = value },
      }),
    })
    app.use(i18n)
    app.mount(host)
    await flush()
  }

  it('показывает Platform Admin форму Workspace и создаёт его через Configurator.createWorkspace', async () => {
    await mountOpenedModal()

    expect(document.body.textContent).not.toContain('Выберите поддерживаемый тип документа')
    expect(document.getElementById('create-workspace-name')).not.toBeNull()

    setInput('create-workspace-name', 'Словари REST')
    setInput('create-workspace-identity', 'vocab-rest')
    await flush()

    const submit = [...document.querySelectorAll('button')]
      .find(button => button.textContent?.trim() === 'Создать')
    expect(submit?.disabled).toBe(false)
    submit!.click()
    await flush()

    expect(mocks.createWorkspace).toHaveBeenCalledWith({
      identity: 'vocab-rest',
      displayName: 'Словари REST',
      description: '',
    })
  })

  it('не предлагает форму Workspace без Platform Admin', async () => {
    mocks.session.state = { status: 'authenticated', session: { platformAdmin: false, workspaces: [] } }
    await mountOpenedModal()

    expect(document.getElementById('create-workspace-name')).toBeNull()
    expect(document.body.textContent).toContain('Выберите поддерживаемый тип документа')
  })
})
