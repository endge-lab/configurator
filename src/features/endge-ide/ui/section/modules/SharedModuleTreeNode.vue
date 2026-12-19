<script setup lang="ts">
import type { Component } from 'vue'
import type { CatalogModule } from '@/features/endge-ide/adapters/backend/ServiceBackendModulesHttp_Adapter'
import { ComponentType, DomainSectionType, Endge } from '@endge/core'
import { Archive, ChevronDown, ChevronRight, CircleDot, Lock, Package, Play } from 'lucide-vue-next'
import { computed, onScopeDispose, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { getIconComponent } from '@/components/layouts/grid/icons'
import { useConfiguratorSession } from '@/features/configurator-session/ui/configurator-session-context'
import { EndgeIDE } from '@/features/endge-ide/EndgeIDE'
import { moduleDocumentPresentation } from '@/features/endge-ide/services/shared-modules/module-usage-tree'
import { loadSharedModuleDraft, MODULE_ARTIFACT_VISUAL, MODULE_FOLDER_VISUAL, moduleResourceVisual, sharedModuleDraft } from '@/features/endge-ide/services/shared-modules/shared-module-visuals'

// Строка каталога модулей в дереве «Инфраструктура → Модули». Подключённые к
// текущему Workspace модули отмечены play-иконкой; остальные приглушены.
// Администратор платформы видит структуру черновика (как во вкладке модуля),
// остальные — опубликованную структуру подключённого модуля.
const props = defineProps<{ entry: CatalogModule, depth: number, active: boolean, rowClass: string | string[], rowStyle: (depth: number) => Record<string, string> }>()
const emit = defineEmits<{ open: [], contextmenu: [event: MouseEvent], drop: [event: DragEvent] }>()
const { t } = useI18n()
const revision = ref(0)
onScopeDispose(Endge.domain.subscribe(() => {
  revision.value += 1
}))
const module = computed(() => {
  void revision.value
  return Endge.domain.sharedModules.get(props.entry.identity)
})
const { state: sessionState } = useConfiguratorSession()
const canEdit = computed(() => sessionState.value.status === 'authenticated' && sessionState.value.session.platformAdmin)
const draft = computed(() => canEdit.value ? sharedModuleDraft(props.entry.identity) : undefined)
const expanded = ref(false)
const dragOver = ref(false)

watch([expanded, canEdit], ([open, editor]) => {
  if (open && editor && !draft.value) {
    void loadSharedModuleDraft(EndgeIDE.moduleCatalog.transport, props.entry.identity).catch(() => undefined)
  }
})

interface Row { key: string, depth: number, label: string, kind: 'folder' | 'document' | 'resource', icon: string, colorClass: string, collection?: string, identity?: string, exported?: boolean, resource?: string, tooltip?: string }

// Перетаскивание в Visual Composition вставляет ссылку на экспорт по AST Source.
const SECTIONS: Record<string, { sectionType: string, docType?: string }> = {
  'compositions': { sectionType: DomainSectionType.Composition },
  'queries': { sectionType: DomainSectionType.Query },
  'filters': { sectionType: DomainSectionType.Filters },
  'stores': { sectionType: DomainSectionType.Store },
  'styles': { sectionType: DomainSectionType.Style },
  'i18n-bundles': { sectionType: DomainSectionType.I18nBundles },
  'components': { sectionType: DomainSectionType.Component, docType: ComponentType.SFC },
}
// Одинаковая форма структуры для черновика и опубликованного снимка.
const structure = computed(() => {
  const value = draft.value
  if (value) {
    return {
      folders: value.folders.map(folder => ({ identity: folder.identity, displayName: folder.displayName, parentIdentity: folder.parentIdentity ?? null })),
      documents: value.documents.map(document => ({ collection: document.type, identity: document.identity, displayName: document.displayName, folderIdentity: document.folderIdentity ?? null, exported: document.exported })),
      resources: value.resources.map(resource => ({ id: resource.id, kind: resource.kind, label: resource.label, folderIdentity: resource.folderIdentity ?? null })),
      artifacts: value.artifacts.map(artifact => ({ id: artifact.id, label: artifact.manifest.exports.map(item => item.id).join(', ') || artifact.sha256.slice(0, 12) })),
    }
  }
  const published = module.value
  if (!published) {
    return null
  }
  return {
    folders: published.folders.map(folder => ({ identity: folder.identity, displayName: folder.displayName, parentIdentity: folder.parentIdentity ?? null })),
    documents: Object.entries(published.documents).flatMap(([collection, items]) => (items ?? []).map(item => ({
      collection,
      identity: String(item.identity),
      displayName: String(item.displayName ?? item.identity),
      folderIdentity: (item.folderIdentity as string | null | undefined) ?? null,
      exported: item.exported === true,
    }))),
    resources: published.resources.map(resource => ({ id: resource.id, kind: resource.kind as string, label: resource.label, folderIdentity: resource.folderIdentity ?? null })),
    artifacts: [] as Array<{ id: string, label: string }>,
  }
})
const expandable = computed(() => Boolean(module.value) || canEdit.value)

const rows = computed<Row[]>(() => {
  const value = structure.value
  if (!value) {
    return []
  }
  const result: Row[] = []
  const visit = (parent: string | null, depth: number): void => {
    for (const folder of value.folders.filter(item => item.parentIdentity === parent)) {
      result.push({ key: `folder:${folder.identity}`, depth, label: folder.displayName, kind: 'folder', ...MODULE_FOLDER_VISUAL })
      visit(folder.identity, depth + 1)
    }
    for (const document of value.documents.filter(item => item.folderIdentity === parent)) {
      result.push({ key: `${document.collection}:${document.identity}`, depth, label: document.displayName, kind: 'document', collection: document.collection, identity: document.identity, exported: document.exported, ...moduleDocumentPresentation(document.collection, document.identity) })
    }
    for (const resource of value.resources.filter(item => item.folderIdentity === parent)) {
      const reference = `${props.entry.identity}:${resource.id}`
      result.push({ key: `resource:${resource.id}`, depth, label: resource.label, kind: 'resource', exported: true, resource: reference, tooltip: `resource('${reference}')`, ...moduleResourceVisual(resource.kind) })
    }
  }
  visit(null, props.depth + 1)
  return result
})

// Артефакты — свёрнутая группа в конце, как во вкладке «Структура».
const artifactsOpen = ref(false)
const artifactIcon = getIconComponent(MODULE_ARTIFACT_VISUAL.icon) as Component

function rowIcon(row: Row): Component {
  return getIconComponent(row.icon) as Component
}

function openDocument(row: Row): void {
  if (row.collection && row.identity) {
    EndgeIDE.tabs.openSharedModuleDocument({ identity: props.entry.identity, name: props.entry.name }, row.collection, { identity: row.identity, displayName: row.label })
  }
}

function onDragStart(row: Row, event: DragEvent): void {
  const payload = row.resource
    ? [{ kind: 'module-resource', identity: row.resource }]
    : row.collection && row.identity && row.exported
      ? [{ kind: 'document', identity: `${props.entry.identity}:${row.identity}`, ...SECTIONS[row.collection] }]
      : []
  if (!payload.length || !event.dataTransfer) {
    event.preventDefault()
    return
  }
  event.dataTransfer.setData('application/x-endge-domain-entity', JSON.stringify(payload))
  event.dataTransfer.effectAllowed = 'copy'
}

function onDrop(event: DragEvent): void {
  dragOver.value = false
  emit('drop', event)
}
</script>

<template>
  <div
    class="flex w-full items-center"
    :class="[rowClass, active ? 'bg-primary/30 ring-1 ring-secondary/70' : '', module ? '' : 'opacity-60', dragOver ? 'ring-1 ring-primary' : '']"
    :style="rowStyle(depth)"
    :data-connected="module ? 'true' : 'false'"
    data-testid="catalog-module-row"
    @dragover.prevent="dragOver = true"
    @dragleave="dragOver = false"
    @drop.prevent="onDrop"
    @contextmenu="emit('contextmenu', $event)"
  >
    <button
      type="button"
      class="size-4 shrink-0"
      :aria-label="expanded ? t('sharedModules.collapse') : t('sharedModules.expand')"
      :aria-expanded="expanded"
      :disabled="!expandable"
      @click.stop="expanded = !expanded"
    >
      <template v-if="expandable">
        <ChevronDown v-if="expanded" class="size-4" />
        <ChevronRight v-else class="size-4" />
      </template>
    </button>
    <button type="button" class="flex min-w-0 flex-1 items-center gap-1 text-left" :data-tooltip="entry.identity" @click.stop="emit('open')">
      <Package class="size-4 shrink-0 text-teal-600" aria-hidden="true" />
      <span class="truncate">{{ entry.name }}</span>
    </button>
    <CircleDot v-if="draft?.hasUnpublishedChanges" class="ml-auto size-3 shrink-0 text-amber-500" :data-tooltip="t('sharedModules.hasUnpublished')" :aria-label="t('sharedModules.hasUnpublished')" data-testid="module-unpublished" />
    <Archive v-if="module?.archived" class="size-3.5 shrink-0 text-amber-500" :data-tooltip="t('sharedModules.archivedShort')" :aria-label="t('sharedModules.archivedShort')" />
    <!-- Подключённый модуль отмечен только play-иконкой справа. -->
    <button
      v-if="module"
      type="button"
      class="inline-flex size-5 shrink-0 items-center justify-center rounded text-emerald-500 hover:bg-primary/20"
      :data-tooltip="t('sharedModules.connectedHere')"
      :aria-label="t('sharedModules.connectedHere')"
      data-testid="module-connected"
      @click.stop="emit('open')"
    >
      <Play class="size-3.5" />
    </button>
  </div>
  <template v-if="expanded && expandable">
    <div
      v-for="row in rows"
      :key="row.key"
      class="flex w-full items-center gap-1"
      :class="rowClass"
      :style="rowStyle(row.depth)"
      role="treeitem"
      :draggable="row.kind !== 'folder' && (row.exported || !!row.resource)"
      @dragstart="onDragStart(row, $event)"
    >
      <span class="size-4 shrink-0" aria-hidden="true" />
      <component :is="rowIcon(row)" class="size-4 shrink-0" :class="row.colorClass" aria-hidden="true" />
      <button v-if="row.kind === 'document'" type="button" class="min-w-0 truncate text-left" @click.stop="openDocument(row)">
        {{ row.label }}
      </button>
      <span v-else class="min-w-0 truncate" :data-tooltip="row.tooltip">{{ row.label }}</span>
      <Lock v-if="row.kind === 'document' && !row.exported" class="ml-auto size-3 shrink-0 text-muted-foreground" :data-tooltip="t('sharedModules.internal')" :aria-label="t('sharedModules.internal')" />
    </div>
    <template v-if="structure?.artifacts.length">
      <button
        type="button"
        class="flex w-full items-center gap-1 text-left"
        :class="rowClass"
        :style="rowStyle(depth + 1)"
        role="treeitem"
        :aria-expanded="artifactsOpen"
        @click.stop="artifactsOpen = !artifactsOpen"
      >
        <ChevronDown v-if="artifactsOpen" class="size-4 shrink-0" aria-hidden="true" />
        <ChevronRight v-else class="size-4 shrink-0" aria-hidden="true" />
        <component :is="artifactIcon" class="size-4 shrink-0" :class="MODULE_ARTIFACT_VISUAL.colorClass" aria-hidden="true" />
        <span class="truncate">{{ t('sharedModules.artifacts') }}</span>
        <span class="text-xs text-muted-foreground">{{ structure.artifacts.length }}</span>
      </button>
      <template v-if="artifactsOpen">
        <div v-for="artifact in structure.artifacts" :key="artifact.id" class="flex w-full items-center gap-1" :class="rowClass" :style="rowStyle(depth + 2)" role="treeitem">
          <span class="size-4 shrink-0" aria-hidden="true" />
          <component :is="artifactIcon" class="size-4 shrink-0" :class="MODULE_ARTIFACT_VISUAL.colorClass" aria-hidden="true" />
          <span class="min-w-0 truncate">{{ artifact.label }}</span>
        </div>
      </template>
    </template>
    <p v-if="!rows.length && !structure?.artifacts.length" class="text-xs text-muted-foreground" :style="rowStyle(depth + 1)">
      {{ draft || module?.commit ? t('sharedModules.emptyStructure') : t('sharedModules.notPublished') }}
    </p>
  </template>
</template>
