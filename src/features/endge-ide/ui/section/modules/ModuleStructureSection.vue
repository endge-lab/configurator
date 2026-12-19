<script setup lang="ts">
import type { Component } from 'vue'
import type { SharedModuleDraft, SharedModuleFolder } from '@/features/endge-ide/adapters/backend/ServiceBackendModulesHttp_Adapter'
import { Endge } from '@endge/core'
import { Check, ChevronDown, ChevronRight, FilePlus, FileUp, FolderPlus, Globe, Lock, Shapes, Trash2 } from 'lucide-vue-next'
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { toast } from 'vue-sonner'
import { getIconComponent } from '@/components/layouts/grid/icons'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { EndgeIDE } from '@/features/endge-ide/EndgeIDE'
import { moduleDocumentPresentation } from '@/features/endge-ide/services/shared-modules/module-usage-tree'
import { SHARED_MODULE_COLLECTIONS } from '@/features/endge-ide/services/shared-modules/shared-module-actions'
import { MODULE_ARTIFACT_VISUAL, MODULE_FOLDER_VISUAL, moduleResourceVisual } from '@/features/endge-ide/services/shared-modules/shared-module-visuals'

// Дерево модуля: строка модуля — корень, папки произвольной вложенности со
// смешанными видами документов, экспорты и ресурсы. Перенос и переименование
// папок не меняют ссылки module:entity.
const props = defineProps<{ identity: string, name: string, draft?: SharedModuleDraft, canEdit: boolean }>()
const emit = defineEmits<{ changed: [] }>()
const { t } = useI18n()
const transport = EndgeIDE.moduleCatalog.transport

interface TreeItem {
  key: string
  depth: number
  kind: 'folder' | 'document' | 'resource'
  resourceKind?: string
  label: string
  detail: string
  folder?: SharedModuleFolder
  collection?: string
  identity: string
  exported?: boolean
  revision?: number
}

const published = computed(() => Endge.domain.sharedModules.get(props.identity))

// Draft for platform admins; the published, delivered state for subscribers.
const source = computed(() => {
  if (props.draft) {
    return {
      folders: props.draft.folders.map(folder => ({ identity: folder.identity, displayName: folder.displayName, parentIdentity: folder.parentIdentity ?? null, folder })),
      documents: props.draft.documents.map(document => ({ collection: document.type, identity: document.identity, displayName: document.displayName, folderIdentity: document.folderIdentity ?? null, exported: document.exported, revision: document.revision })),
      resources: props.draft.resources.map(resource => ({ id: resource.id, kind: resource.kind, label: resource.label, contract: resource.contract, folderIdentity: resource.folderIdentity ?? null, revision: resource.revision })),
      artifacts: props.draft.artifacts,
    }
  }
  const module = published.value
  return {
    folders: (module?.folders ?? []).map(folder => ({ identity: folder.identity, displayName: folder.displayName, parentIdentity: folder.parentIdentity ?? null, folder: undefined })),
    documents: Object.entries(module?.documents ?? {}).flatMap(([collection, documents]) => (documents ?? []).map(document => ({
      collection,
      identity: String(document.identity),
      displayName: String(document.displayName ?? document.identity),
      folderIdentity: (document.folderIdentity as string | null | undefined) ?? null,
      exported: document.exported === true,
      revision: document.state.revision,
    }))),
    resources: (module?.resources ?? []).map(resource => ({ id: resource.id, kind: resource.kind, label: resource.label, contract: resource.contract, folderIdentity: resource.folderIdentity ?? null, revision: 0 })),
    artifacts: [],
  }
})

const tree = computed<TreeItem[]>(() => {
  const items: TreeItem[] = []
  const visit = (parent: string | null, depth: number): void => {
    for (const folder of source.value.folders.filter(item => (item.parentIdentity ?? null) === parent)) {
      items.push({ key: `folder:${folder.identity}`, depth, kind: 'folder', label: folder.displayName, detail: folder.identity, folder: folder.folder as SharedModuleFolder | undefined, identity: folder.identity })
      visit(folder.identity, depth + 1)
    }
    for (const document of source.value.documents.filter(item => (item.folderIdentity ?? null) === parent)) {
      items.push({ key: `document:${document.collection}:${document.identity}`, depth, kind: 'document', label: document.displayName, detail: `${document.collection} · ${props.identity}:${document.identity}`, collection: document.collection, identity: document.identity, exported: document.exported, revision: document.revision })
    }
    for (const resource of source.value.resources.filter(item => (item.folderIdentity ?? null) === parent)) {
      items.push({ key: `resource:${resource.id}`, depth, kind: 'resource', resourceKind: resource.kind, label: resource.label, detail: `${resource.contract} · resource('${props.identity}:${resource.id}')`, identity: resource.id, exported: true, revision: resource.revision })
    }
  }
  visit(null, 1)
  return items
})

// Артефакты не лежат в папках: это загруженный код, на который ссылаются
// ресурсы. Они собраны в свёрнутую группу, чтобы не загромождать дерево.
const artifactsOpen = ref(false)
const artifacts = computed(() => source.value.artifacts.map(artifact => ({
  id: artifact.id,
  label: artifact.manifest.exports.map(item => item.id).join(', ') || artifact.sha256.slice(0, 12),
  sha: artifact.sha256.slice(0, 7),
  detail: t('sharedModules.artifactTooltip', { sha: artifact.sha256.slice(0, 12), size: Math.ceil(artifact.size / 1024) }),
})))
const artifactIcon = getIconComponent(MODULE_ARTIFACT_VISUAL.icon) as Component

const RESOURCE_KINDS = ['timeline-preset', 'renderer'] as const
const form = ref<'folder' | 'document' | 'resource' | null>(null)
const folderForm = ref({ identity: '', displayName: '', parentIdentity: '' })
const documentForm = ref({ collection: 'types', identity: '', folderIdentity: '', exported: true })
const resourceForm = ref({ id: '', label: '', kind: 'timeline-preset' as 'timeline-preset' | 'renderer', definition: '{\n  "name": "resource-load",\n  "options": { "tasks": { "height": 24 } }\n}', artifactId: '', entrypoint: '', contract: 'sfc-renderer:Table' })
const busy = ref(false)

// Виды документов для меню «Документ»: иконка и название вида вместо имени коллекции.
const KIND_LABELS = computed<Record<string, string>>(() => ({
  'types': t('sharedModules.kinds.types'),
  'queries': t('sharedModules.kinds.queries'),
  'stores': t('sharedModules.kinds.stores'),
  'updates': t('sharedModules.kinds.updates'),
  'compositions': t('sharedModules.kinds.compositions'),
  'components': t('sharedModules.kinds.components'),
  'computations': t('sharedModules.kinds.computations'),
  'converters': t('sharedModules.kinds.converters'),
  'filters': t('sharedModules.kinds.filters'),
  'styles': t('sharedModules.kinds.styles'),
  'i18n-bundles': t('sharedModules.kinds.i18n-bundles'),
  'mocks': t('sharedModules.kinds.mocks'),
  'data-views': t('sharedModules.kinds.data-views'),
}))
const documentKinds = computed(() => SHARED_MODULE_COLLECTIONS.map((collection) => {
  const visual = moduleDocumentPresentation(collection, '')
  return { collection, label: KIND_LABELS.value[collection] ?? collection, icon: getIconComponent(visual.icon) as Component, colorClass: visual.colorClass }
}))
const selectedKind = computed(() => documentKinds.value.find(item => item.collection === documentForm.value.collection))

const TEMPLATES: Record<string, { source: string, sourceVersion: number } | undefined> = {
  types: { source: 'defineType({\n  code: field(\'String\'),\n})\n', sourceVersion: 1 },
  queries: { source: 'defineQuery({\n  kind: \'rest\',\n  request: { endpoint: \'https://example.test\', path: \'/\', method: \'GET\' },\n})\n', sourceVersion: 2 },
  compositions: { source: 'defineComposition({\n  runtimes: {},\n})\n', sourceVersion: 1 },
  stores: { source: 'defineStore({\n  state: {},\n})\n', sourceVersion: 1 },
  components: { source: '<template>\n  <Table :rows="[]" />\n</template>\n', sourceVersion: 1 },
}

async function run(action: () => Promise<unknown>, success: string): Promise<void> {
  busy.value = true
  try {
    await action()
    toast.success(success)
    emit('changed')
  }
  catch (cause) {
    toast.error(t('sharedModules.actionFailed'), { description: cause instanceof Error ? cause.message : String(cause) })
  }
  finally {
    busy.value = false
  }
}

function openForm(kind: 'folder' | 'document' | 'resource'): void {
  form.value = form.value === kind ? null : kind
}

// Identity папки выводится из названия; он виден в подсказке строки дерева.
function syncIdentity(value: { identity: string, displayName: string }): void {
  value.identity = value.displayName.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || `folder-${Date.now().toString(36)}`
}

function createFolder(): Promise<void> {
  const values = folderForm.value
  return run(() => transport.saveFolder(props.identity, { identity: values.identity, displayName: values.displayName || values.identity, parentIdentity: values.parentIdentity || null }), t('sharedModules.folderCreated')).then(() => {
    folderForm.value = { identity: '', displayName: '', parentIdentity: '' }
    form.value = null
  })
}

function createDocument(): Promise<void> {
  const values = documentForm.value
  const template = TEMPLATES[values.collection]
  return run(() => transport.createDocument(props.identity, values.collection, {
    identity: values.identity,
    displayName: values.identity,
    exported: values.exported,
    ...(values.folderIdentity ? { folderIdentity: values.folderIdentity } : {}),
    ...(template ?? {}),
  }), t('sharedModules.documentCreated')).then(() => {
    form.value = null
  })
}

function createResource(): Promise<void> {
  const values = resourceForm.value
  return run(async () => {
    const definition = values.kind === 'timeline-preset' && !values.artifactId ? JSON.parse(values.definition) as Record<string, unknown> : null
    await transport.saveResource(props.identity, {
      id: values.id,
      kind: values.kind,
      contract: values.kind === 'renderer' ? values.contract : 'timeline-preset',
      label: values.label || values.id,
      definition,
      artifactId: values.artifactId || null,
      entrypoint: values.artifactId ? values.entrypoint : null,
    })
  }, t('sharedModules.resourceSaved')).then(() => {
    form.value = null
  })
}

const artifactExports = computed(() => props.draft?.artifacts.find(item => item.id === resourceForm.value.artifactId)?.manifest.exports ?? [])

function uploadArtifact(event: Event): void {
  const file = (event.target as HTMLInputElement).files?.[0]
  if (file) {
    void run(() => transport.uploadArtifact(props.identity, file), t('sharedModules.artifactUploaded'))
  }
}

function toggleExport(item: TreeItem): void {
  if (item.kind === 'document' && item.collection && item.revision) {
    void run(() => transport.patchDocument(props.identity, item.collection!, item.identity, item.revision!, { exported: !item.exported }), t('sharedModules.exportChanged'))
  }
}

function remove(item: TreeItem): void {
  if (item.kind === 'document' && item.collection && item.revision) {
    void run(() => transport.patchDocument(props.identity, item.collection!, item.identity, item.revision!, { deleted: true }), t('sharedModules.removed'))
  }
  else if (item.kind === 'resource' && item.revision) {
    void run(() => transport.deleteResource(props.identity, item.identity, item.revision!), t('sharedModules.removed'))
  }
  else if (item.kind === 'folder' && item.folder) {
    const folder = item.folder
    void run(() => transport.saveFolder(props.identity, { identity: folder.identity, displayName: folder.displayName, parentIdentity: folder.parentIdentity ?? null, deleted: true }, { identity: folder.identity, revision: folder.revision }), t('sharedModules.removed'))
  }
}

// Иконка и цвет строки: папка, вид документа или вид ресурса.
function visual(item: TreeItem): { icon: Component, colorClass: string } {
  const value = item.kind === 'folder'
    ? MODULE_FOLDER_VISUAL
    : item.kind === 'resource'
      ? moduleResourceVisual(item.resourceKind)
      : moduleDocumentPresentation(item.collection ?? '', item.identity)
  return { icon: getIconComponent(value.icon) as Component, colorClass: value.colorClass }
}

function startDocument(collection: string): void {
  documentForm.value = { ...documentForm.value, collection, identity: '' }
  form.value = 'document'
}

function open(item: TreeItem): void {
  if (item.kind === 'document' && item.collection) {
    EndgeIDE.tabs.openSharedModuleDocument({ identity: props.identity, name: props.name }, item.collection, { identity: item.identity, displayName: item.label })
  }
}
</script>

<template>
  <section class="space-y-2">
    <div v-if="canEdit" class="flex items-center gap-0.5" role="toolbar" :aria-label="t('sharedModules.structure')">
      <Button size="icon" variant="ghost" class="h-7 w-7" :disabled="busy" :data-tooltip="t('sharedModules.newFolder')" :aria-label="t('sharedModules.newFolder')" @click="openForm('folder')">
        <FolderPlus class="size-4" />
      </Button>
      <DropdownMenu>
        <DropdownMenuTrigger as-child>
          <Button size="icon" variant="ghost" class="h-7 w-7" :disabled="busy" :data-tooltip="t('sharedModules.newDocument')" :aria-label="t('sharedModules.newDocument')">
            <FilePlus class="size-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start">
          <DropdownMenuItem v-for="kind in documentKinds" :key="kind.collection" @select="startDocument(kind.collection)">
            <component :is="kind.icon" class="size-4" :class="kind.colorClass" />
            {{ kind.label }}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <Button size="icon" variant="ghost" class="h-7 w-7" :disabled="busy" :data-tooltip="t('sharedModules.newResource')" :aria-label="t('sharedModules.newResource')" @click="openForm('resource')">
        <Shapes class="size-4" />
      </Button>
      <label class="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-md hover:bg-accent" :data-tooltip="t('sharedModules.uploadArtifact')" :aria-label="t('sharedModules.uploadArtifact')">
        <FileUp class="size-4" />
        <input type="file" accept=".zip" class="sr-only" @change="uploadArtifact">
      </label>
    </div>

    <form v-if="form === 'folder'" class="flex items-center gap-1" @submit.prevent="createFolder">
      <Input v-model="folderForm.displayName" required class="h-8" :placeholder="t('sharedModules.displayName')" :aria-label="t('sharedModules.displayName')" @input="syncIdentity(folderForm)" />
      <select v-model="folderForm.parentIdentity" class="h-8 rounded-md border bg-background px-2 text-sm" :aria-label="t('sharedModules.parentFolder')">
        <option value="">
          {{ name }}
        </option>
        <option v-for="folder in source.folders" :key="folder.identity" :value="folder.identity">
          {{ folder.displayName }}
        </option>
      </select>
      <Button size="icon" type="submit" class="h-8 w-8" :disabled="busy" :data-tooltip="t('sharedModules.create')" :aria-label="t('sharedModules.create')">
        <Check class="size-4" />
      </Button>
    </form>

    <form v-if="form === 'document'" class="flex items-center gap-1" @submit.prevent="createDocument">
      <component :is="selectedKind?.icon" v-if="selectedKind" class="size-4 shrink-0" :class="selectedKind.colorClass" :data-tooltip="selectedKind.label" :aria-label="t('sharedModules.documentKind')" />
      <Input v-model="documentForm.identity" required class="h-8" :placeholder="selectedKind?.label ?? t('sharedModules.identity')" :aria-label="t('sharedModules.identity')" />
      <select v-model="documentForm.folderIdentity" class="h-8 rounded-md border bg-background px-2 text-sm" :aria-label="t('sharedModules.parentFolder')">
        <option value="">
          {{ name }}
        </option>
        <option v-for="folder in source.folders" :key="folder.identity" :value="folder.identity">
          {{ folder.displayName }}
        </option>
      </select>
      <Button size="icon" type="button" variant="ghost" class="h-8 w-8" :aria-pressed="documentForm.exported" :data-tooltip="documentForm.exported ? t('sharedModules.exported') : t('sharedModules.internal')" :aria-label="t('sharedModules.exported')" @click="documentForm.exported = !documentForm.exported">
        <Globe v-if="documentForm.exported" class="size-4 text-sky-500" />
        <Lock v-else class="size-4 text-muted-foreground" />
      </Button>
      <Button size="icon" type="submit" class="h-8 w-8" :disabled="busy" :data-tooltip="t('sharedModules.create')" :aria-label="t('sharedModules.create')">
        <Check class="size-4" />
      </Button>
    </form>

    <form v-if="form === 'resource'" class="grid gap-1" @submit.prevent="createResource">
      <div class="flex items-center gap-1">
        <Input v-model="resourceForm.id" required class="h-8" :placeholder="t('sharedModules.exportId')" :aria-label="t('sharedModules.exportId')" />
        <select v-model="resourceForm.kind" class="h-8 rounded-md border bg-background px-2 text-sm" :aria-label="t('sharedModules.resourceKind')">
          <option v-for="kind in RESOURCE_KINDS" :key="kind" :value="kind">
            {{ kind === 'renderer' ? t('sharedModules.resourceKindRenderer') : t('sharedModules.resourceKindPreset') }}
          </option>
        </select>
        <select v-model="resourceForm.artifactId" class="h-8 rounded-md border bg-background px-2 text-sm" :aria-label="t('sharedModules.artifact')">
          <option value="">
            {{ resourceForm.kind === 'renderer' ? t('sharedModules.chooseArtifact') : t('sharedModules.declarative') }}
          </option>
          <option v-for="artifact in draft?.artifacts ?? []" :key="artifact.id" :value="artifact.id">
            {{ artifact.manifest.exports.map(item => item.id).join(', ') }}
          </option>
        </select>
        <select v-if="resourceForm.artifactId" v-model="resourceForm.entrypoint" class="h-8 rounded-md border bg-background px-2 text-sm" :aria-label="t('sharedModules.entrypoint')">
          <option v-for="entry in artifactExports" :key="entry.id" :value="entry.entrypoint">
            {{ entry.id }}
          </option>
        </select>
        <Button size="icon" type="submit" class="h-8 w-8" :disabled="busy" :data-tooltip="t('sharedModules.save')" :aria-label="t('sharedModules.save')">
          <Check class="size-4" />
        </Button>
      </div>
      <textarea v-if="resourceForm.kind === 'timeline-preset' && !resourceForm.artifactId" v-model="resourceForm.definition" rows="5" class="rounded-md border bg-background p-2 font-mono text-xs" :aria-label="t('sharedModules.definition')" />
    </form>

    <div role="tree" :aria-label="t('sharedModules.structure')">
      <p v-if="!tree.length" class="py-1 text-sm text-muted-foreground" role="status">
        {{ draft || published ? t('sharedModules.emptyStructure') : t('sharedModules.structureUnavailable') }}
      </p>
      <div
        v-for="item in tree"
        :key="item.key"
        class="group flex h-7 items-center gap-1.5 rounded px-1 text-sm hover:bg-primary/10"
        :style="{ paddingLeft: `${(item.depth - 1) * 1}rem` }"
        role="treeitem"
        :data-tooltip="item.detail"
      >
        <component :is="visual(item).icon" class="size-4 shrink-0" :class="visual(item).colorClass" />
        <button type="button" class="min-w-0 truncate text-left" :disabled="item.kind !== 'document'" @click="open(item)">
          {{ item.label }}
        </button>
        <span class="ml-auto flex shrink-0 items-center gap-0.5">
          <Button
            v-if="item.kind === 'document'"
            size="icon"
            variant="ghost"
            class="h-6 w-6"
            :disabled="!canEdit || busy"
            :aria-pressed="item.exported"
            :data-tooltip="item.exported ? t('sharedModules.exported') : t('sharedModules.internal')"
            :aria-label="item.exported ? t('sharedModules.exported') : t('sharedModules.internal')"
            @click="toggleExport(item)"
          >
            <Globe v-if="item.exported" class="size-3.5 text-sky-500" />
            <Lock v-else class="size-3.5 text-muted-foreground" />
          </Button>
          <Button v-if="canEdit" size="icon" variant="ghost" class="h-6 w-6 opacity-0 group-hover:opacity-100 focus:opacity-100" :aria-label="t('sharedModules.remove')" :data-tooltip="t('sharedModules.remove')" :disabled="busy" @click="remove(item)">
            <Trash2 class="size-3.5" />
          </Button>
        </span>
      </div>
      <template v-if="artifacts.length">
        <button
          type="button"
          class="flex h-7 w-full items-center gap-1.5 rounded px-1 text-left text-sm hover:bg-primary/10"
          role="treeitem"
          :aria-expanded="artifactsOpen"
          data-testid="module-artifacts"
          @click="artifactsOpen = !artifactsOpen"
        >
          <ChevronDown v-if="artifactsOpen" class="size-3.5 shrink-0 text-muted-foreground" />
          <ChevronRight v-else class="size-3.5 shrink-0 text-muted-foreground" />
          <component :is="artifactIcon" class="size-4 shrink-0" :class="MODULE_ARTIFACT_VISUAL.colorClass" />
          <span class="truncate">{{ t('sharedModules.artifacts') }}</span>
          <span class="text-xs text-muted-foreground">{{ artifacts.length }}</span>
        </button>
        <template v-if="artifactsOpen">
          <div v-for="artifact in artifacts" :key="artifact.id" class="flex h-7 items-center gap-1.5 rounded px-1 pl-6 text-sm hover:bg-primary/10" role="treeitem" :data-tooltip="artifact.detail">
            <component :is="artifactIcon" class="size-4 shrink-0" :class="MODULE_ARTIFACT_VISUAL.colorClass" />
            <span class="min-w-0 truncate">{{ artifact.label }}</span>
            <code class="ml-auto shrink-0 text-xs text-muted-foreground">{{ artifact.sha }}</code>
          </div>
        </template>
      </template>
    </div>
  </section>
</template>
