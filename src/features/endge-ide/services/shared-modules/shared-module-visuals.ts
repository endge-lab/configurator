import type { SharedModuleState } from '@/features/endge-ide/adapters/backend/ServiceBackendModulesHttp_Adapter'
import { shallowRef } from 'vue'

// Иконки элементов модуля, общие для вкладки «Структура» и дерева домена.
// Документы берут иконку своего вида (moduleDocumentPresentation), ресурсы и
// артефакты — собственные, чтобы их не путать с документами и самим модулем.
export const MODULE_RESOURCE_VISUALS: Record<'renderer' | 'timeline-preset', { icon: string, colorClass: string }> = {
  'renderer': { icon: 'Paintbrush', colorClass: 'text-fuchsia-500' },
  'timeline-preset': { icon: 'GanttChart', colorClass: 'text-amber-500' },
}
export const MODULE_ARTIFACT_VISUAL = { icon: 'FileArchive', colorClass: 'text-indigo-400' }
export const MODULE_FOLDER_VISUAL = { icon: 'Folder', colorClass: 'text-muted-foreground' }

export function moduleResourceVisual(kind: string | undefined): { icon: string, colorClass: string } {
  return MODULE_RESOURCE_VISUALS[kind as 'renderer'] ?? MODULE_RESOURCE_VISUALS.renderer
}

// Текущее состояние модулей, загруженное вкладкой модуля или деревом домена. Изменение
// структуры во вкладке сразу видно в дереве домена.
const states = shallowRef(new Map<string, SharedModuleState>())

export function sharedModuleState(identity: string): SharedModuleState | undefined {
  return states.value.get(identity)
}

export function forgetSharedModuleState(identity: string): void {
  if (states.value.delete(identity)) {
    states.value = new Map(states.value)
  }
}

export function storeSharedModuleState(identity: string, state: SharedModuleState): void {
  const next = new Map(states.value)
  next.set(identity, state)
  states.value = next
}

export async function loadSharedModuleState(transport: { state: (identity: string, signal?: AbortSignal) => Promise<SharedModuleState> }, identity: string, signal?: AbortSignal): Promise<SharedModuleState> {
  const state = await transport.state(identity, signal)
  if (!signal?.aborted) {
    storeSharedModuleState(identity, state)
  }
  return state
}
