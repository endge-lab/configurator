<script setup lang="ts">
import type { Component } from 'vue'
import type { SharedModuleRevision } from '@/features/endge-ide/adapters/backend/ServiceBackendModulesHttp_Adapter'
import { ArrowRightLeft, History, Pencil, Plus, RotateCcw, Trash2 } from 'lucide-vue-next'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { getIconComponent } from '@/components/layouts/grid/icons'
import { Button } from '@/components/ui/button'
import { moduleDocumentPresentation } from '@/features/endge-ide/services/shared-modules/module-usage-tree'
import { MODULE_FOLDER_VISUAL } from '@/features/endge-ide/services/shared-modules/shared-module-visuals'

// Ревизии модуля: что изменилось, кем и когда. Любую можно вернуть — откат
// записывается новой ревизией, поэтому ничего не теряется.
defineProps<{ items: SharedModuleRevision[], canEdit: boolean, busy?: boolean, indent?: boolean }>()
const emit = defineEmits<{ restore: [revision: SharedModuleRevision] }>()
const { t } = useI18n()
const SEPARATOR = '·'
const RESOURCE_ICON = 'Shapes'

const OPERATIONS = computed<Record<SharedModuleRevision['operation'], { icon: Component, colorClass: string, label: string }>>(() => ({
  create: { icon: Plus, colorClass: 'text-emerald-500', label: t('sharedModules.revisionOperation.create') },
  update: { icon: Pencil, colorClass: 'text-sky-500', label: t('sharedModules.revisionOperation.update') },
  delete: { icon: Trash2, colorClass: 'text-destructive', label: t('sharedModules.revisionOperation.delete') },
  restore: { icon: RotateCcw, colorClass: 'text-amber-500', label: t('sharedModules.revisionOperation.restore') },
  transfer: { icon: ArrowRightLeft, colorClass: 'text-violet-500', label: t('sharedModules.revisionOperation.transfer') },
  history: { icon: History, colorClass: 'text-muted-foreground', label: t('sharedModules.revisionOperation.history') },
}))

function entityVisual(item: SharedModuleRevision): { icon: Component, colorClass: string } {
  const value = item.kind === 'folder'
    ? MODULE_FOLDER_VISUAL
    : item.kind === 'resource'
      ? { icon: RESOURCE_ICON, colorClass: 'text-fuchsia-500' }
      : moduleDocumentPresentation(item.type ?? '', item.identity)
  return { icon: getIconComponent(value.icon) as Component, colorClass: value.colorClass }
}

function tooltip(item: SharedModuleRevision): string {
  const author = item.createdBy.displayName || item.createdBy.username || ''
  return [OPERATIONS.value[item.operation].label, item.identity, author, new Date(item.createdAt).toLocaleString()].filter(Boolean).join(` ${SEPARATOR} `)
}
</script>

<template>
  <ol>
    <li
      v-for="item in items"
      :key="item.id"
      class="group flex h-7 items-center gap-1.5 rounded px-1 text-sm hover:bg-primary/10"
      :class="indent ? 'pl-7' : ''"
      :data-tooltip="tooltip(item)"
      data-testid="module-revision"
      :data-operation="item.operation"
    >
      <component :is="OPERATIONS[item.operation].icon" class="size-3.5 shrink-0" :class="OPERATIONS[item.operation].colorClass" :aria-label="OPERATIONS[item.operation].label" />
      <component :is="entityVisual(item).icon" class="size-4 shrink-0" :class="entityVisual(item).colorClass" aria-hidden="true" />
      <span class="min-w-0 flex-1 truncate">{{ item.displayName || item.identity }}</span>
      <Button
        v-if="canEdit"
        size="icon"
        variant="ghost"
        class="h-6 w-6 opacity-0 group-hover:opacity-100 focus:opacity-100"
        :disabled="busy"
        :data-tooltip="t('sharedModules.restoreRevision')"
        :aria-label="t('sharedModules.restoreRevision')"
        data-testid="module-revision-restore"
        @click="emit('restore', item)"
      >
        <RotateCcw class="size-3.5" />
      </Button>
    </li>
  </ol>
</template>
