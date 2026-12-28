import type { SharedModuleDocument, SharedModuleUsageWorkspace } from '@/features/endge-ide/adapters/backend/ServiceBackendModulesHttp_Adapter'
import type { ModuleTypeSession } from '@/features/endge-ide/services/shared-modules/module-type-session'
import { Endge, qualifiedIdentity } from '@endge/core'
import { refDebounced } from '@vueuse/core'
import { computed, ref, shallowRef, watch } from 'vue'
import { toast } from 'vue-sonner'
import { EndgeIDE } from '@/features/endge-ide/EndgeIDE'
import { buildDocumentDependencyHierarchy } from '@/features/endge-ide/services/document-dependencies/document-dependency-graph'
import { buildModuleUsageTree, presentationType } from '@/features/endge-ide/services/shared-modules/module-usage-tree'

export interface ModuleTypeBinding {
  module: string
  name: string
  identity: string
  documents: SharedModuleDocument[]
  session: ModuleTypeSession
  readonly: boolean
}

export function useModuleTypeDependencies(binding: () => ModuleTypeBinding | undefined) {
  const visible = ref(false)
  const usage = shallowRef<SharedModuleUsageWorkspace[]>([])
  const source = refDebounced(computed(() => visible.value ? binding()?.session.editor.source : undefined), 140)
  const target = computed(() => {
    const owner = binding()
    return owner && visible.value ? qualifiedIdentity(owner.module, owner.identity) : undefined
  })

  watch(target, async (identity, _, onCleanup) => {
    usage.value = []
    const owner = binding()
    if (!identity || !owner) {
      return
    }
    const request = new AbortController()
    onCleanup(() => request.abort())
    try {
      const result = await EndgeIDE.moduleCatalog.transport.usage(owner.module, { target: identity }, request.signal)
      if (!request.signal.aborted) {
        usage.value = result.items
      }
    }
    catch (error) {
      if (!request.signal.aborted && error instanceof Error) {
        toast.error(error.message)
      }
    }
  })

  const tree = computed(() => {
    const owner = binding()
    const identity = target.value
    if (!owner || !identity) {
      return null
    }
    const editor = owner.session.editor
    const result = buildDocumentDependencyHierarchy({
      documentType: 'type',
      id: editor.id,
      identity,
      displayName: editor.name,
      source: source.value ?? editor.source,
    }, owner)
    const incoming = result.root?.children.find(node => node.id.endsWith('/group:used-by'))
    if (incoming) {
      // The Program graph already includes live uses in the current workspace.
      const saved = usage.value.map(workspace => ({
        ...workspace,
        references: workspace.references.filter(ref => ref.call === 'type' && ref.target === identity
          && !(Endge.workspace.isLoaded && Endge.workspace.current.identity === workspace.workspace
            && incoming.children.some(node => !node.moduleDocument && node.identity === ref.identity && node.documentType === presentationType(ref.documentType)))),
      })).filter(workspace => workspace.references.length)
      const workspaces = buildModuleUsageTree({ identity: owner.module, name: owner.name }, saved)
      incoming.children.push(...(workspaces.root?.children[0]?.children ?? []))
    }
    return result
  })

  return { visible, tree }
}
