import type { SharedModuleDraft } from '@/features/endge-ide/adapters/backend/ServiceBackendModulesHttp_Adapter'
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

// Черновики модулей, загруженные вкладкой модуля или деревом домена. Изменение
// структуры во вкладке сразу видно в дереве домена без публикации.
const drafts = shallowRef(new Map<string, SharedModuleDraft>())

export function sharedModuleDraft(identity: string): SharedModuleDraft | undefined {
  return drafts.value.get(identity)
}

export function storeSharedModuleDraft(identity: string, draft: SharedModuleDraft): void {
  const next = new Map(drafts.value)
  next.set(identity, draft)
  drafts.value = next
}

export async function loadSharedModuleDraft(transport: { draft: (identity: string, signal?: AbortSignal) => Promise<SharedModuleDraft> }, identity: string, signal?: AbortSignal): Promise<SharedModuleDraft> {
  const draft = await transport.draft(identity, signal)
  if (!signal?.aborted) {
    storeSharedModuleDraft(identity, draft)
  }
  return draft
}
