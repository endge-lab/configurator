import type { Ref } from 'vue'
import type { SharedModuleUsageWorkspace } from '@/features/endge-ide/adapters/backend/ServiceBackendModulesHttp_Adapter'
import { ref } from 'vue'
import { EndgeIDE } from '@/features/endge-ide/EndgeIDE'

interface ModuleUsageState {
  items: Ref<SharedModuleUsageWorkspace[]>
  loading: Ref<boolean>
  error: Ref<string>
  reload: () => Promise<void>
}

const states = new Map<string, ModuleUsageState>()

/**
 * Single client-side source of module usage per module identity: the central
 * "Usage" section and the "Where used" toolbar panel share it.
 */
export function useModuleUsage(identity: string): ModuleUsageState {
  const existing = states.get(identity)
  if (existing) {
    return existing
  }
  const state: ModuleUsageState = {
    items: ref([]),
    loading: ref(false),
    error: ref(''),
    reload: async () => {
      state.loading.value = true
      state.error.value = ''
      try {
        state.items.value = (await EndgeIDE.moduleCatalog.transport.usage(identity)).items
      }
      catch (cause) {
        state.error.value = cause instanceof Error ? cause.message : String(cause)
      }
      finally {
        state.loading.value = false
      }
    },
  }
  states.set(identity, state)
  return state
}
