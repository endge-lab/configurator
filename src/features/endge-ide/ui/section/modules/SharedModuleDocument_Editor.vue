<script setup lang="ts">
import type { SourceKind } from '@endge/core'
import type { Component } from 'vue'
import type { SharedModuleDocument } from '@/features/endge-ide/adapters/backend/ServiceBackendModulesHttp_Adapter'
import { Endge } from '@endge/core'
import { Globe, Loader2, Lock, Package, Save } from 'lucide-vue-next'
import { computed, ref, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { toast } from 'vue-sonner'
import { getIconComponent } from '@/components/layouts/grid/icons'
import { Button } from '@/components/ui/button'
import { useConfiguratorSession } from '@/features/configurator-session/ui/configurator-session-context'
import { EndgeIDE } from '@/features/endge-ide/EndgeIDE'
import { useEndgeIDEContext } from '@/features/endge-ide/services/context/use-endge-ide-context'
import { moduleDocumentPresentation } from '@/features/endge-ide/services/shared-modules/module-usage-tree'
import { loadSharedModuleState } from '@/features/endge-ide/services/shared-modules/shared-module-visuals'
import SourceDocumentEditorShell from '@/features/endge-ide/ui/components/source-document-editor/SourceDocumentEditorShell.vue'
import SharedModuleSourceEditor from './SharedModuleSourceEditor.vue'

// Документ общего модуля в обычной отдельной вкладке. Администратор платформы
// редактирует текущее состояние модуля (ревизия документа); сохранение сразу
// видно всем подписчикам. Остальные видят Source, доставленный их Workspace.
const props = defineProps<{ module: string, collection: string, identity: string }>()
const { t } = useI18n()
const { state: sessionState } = useConfiguratorSession()
const canEdit = computed(() => sessionState.value.status === 'authenticated' && sessionState.value.session.platformAdmin)
const transport = EndgeIDE.moduleCatalog.transport
const context = useEndgeIDEContext()
const SOURCE_KINDS: Partial<Record<string, SourceKind>> = {
  'types': 'type',
  'queries': 'query',
  'stores': 'store',
  'updates': 'update',
  'compositions': 'composition',
  'computations': 'computation',
  'filters': 'filter',
  'styles': 'style',
  'data-views': 'data-view',
}
const sourceKind = computed(() => SOURCE_KINDS[props.collection])
const kind = computed(() => moduleDocumentPresentation(props.collection, props.identity))
const kindIcon = computed(() => getIconComponent(kind.value.icon) as Component)
const document = shallowRef<SharedModuleDocument>()
const moduleName = ref(props.module)
const source = ref('')
const error = ref('')
const conflict = ref(false)
const saving = ref(false)
const retry = ref(0)
const SEPARATOR = '›'
const dirty = computed(() => typeof document.value?.data.source === 'string' && document.value.data.source !== source.value)

watch([() => [props.module, props.collection, props.identity], retry, canEdit], async (_value, _previous, onCleanup) => {
  const request = new AbortController()
  onCleanup(() => request.abort())
  error.value = ''
  conflict.value = false
  try {
    if (canEdit.value) {
      const state = await transport.state(props.module, request.signal)
      moduleName.value = state.module.name
      document.value = state.documents.find(item => item.type === props.collection && item.identity === props.identity)
    }
    else {
      const module = Endge.domain.sharedModules.get(props.module)
      moduleName.value = module?.name ?? props.module
      const published = module?.documents[props.collection]?.find(item => item.identity === props.identity)
      document.value = published
        ? { id: published.state.id, type: props.collection, identity: props.identity, displayName: String(published.displayName ?? props.identity), data: published, exported: published.exported === true, revision: published.state.revision }
        : undefined
    }
    if (!request.signal.aborted) {
      if (!document.value) {
        error.value = t('sharedModules.documentMissing')
      }
      source.value = String(document.value?.data.source ?? '')
    }
  }
  catch (cause) {
    if (!request.signal.aborted) {
      error.value = cause instanceof Error ? cause.message : String(cause)
    }
  }
}, { immediate: true })

async function save(): Promise<void> {
  if (!document.value || !canEdit.value || saving.value) {
    return
  }
  saving.value = true
  try {
    const saved = await transport.patchDocument(props.module, props.collection, props.identity, document.value.revision, {
      source: source.value,
      ...(typeof document.value.data.sourceVersion === 'number' ? { sourceVersion: document.value.data.sourceVersion } : {}),
    })
    document.value = saved
    toast.success(t('sharedModules.saved'))
    // Изменение сразу живое: подписанное рабочее пространство перечитывает домен.
    void loadSharedModuleState(transport, props.module).catch(() => undefined)
    if (Endge.domain.sharedModules.isConnected(props.module)) {
      void context.reloadCurrentContext()
    }
  }
  catch (cause) {
    conflict.value = (cause as { status?: number }).status === 409
    toast.error(t('sharedModules.saveFailed'), { description: cause instanceof Error ? cause.message : String(cause) })
  }
  finally {
    saving.value = false
  }
}

function openModule(): void {
  EndgeIDE.tabs.openCatalogModule({ id: props.module, identity: props.module, name: moduleName.value, description: '', revision: 0 })
}
</script>

<template>
  <SourceDocumentEditorShell :identity="`${module}:${identity}`" :display-name="document?.displayName">
    <template #left>
      <nav class="flex min-w-0 items-center gap-1 text-sm" :aria-label="t('sharedModules.breadcrumbs')">
        <Button size="sm" variant="ghost" class="h-7 min-w-0 px-1.5" :data-tooltip="module" @click="openModule">
          <Package class="size-4 text-teal-500" />
          <span class="truncate">{{ moduleName }}</span>
        </Button>
        <span class="text-muted-foreground" aria-hidden="true">{{ SEPARATOR }}</span>
        <component :is="kindIcon" class="size-4 shrink-0" :class="kind.colorClass" aria-hidden="true" />
        <span class="truncate font-medium" :data-tooltip="`${module}:${identity}`">{{ document?.displayName ?? identity }}</span>
        <Globe v-if="document?.exported" class="size-3.5 shrink-0 text-sky-500" :data-tooltip="t('sharedModules.exported')" :aria-label="t('sharedModules.exported')" />
        <Lock v-else-if="document" class="size-3.5 shrink-0 text-muted-foreground" :data-tooltip="t('sharedModules.internal')" :aria-label="t('sharedModules.internal')" />
      </nav>
    </template>
    <template #right>
      <Button v-if="canEdit && document" size="icon" variant="ghost" class="h-7 w-7" :disabled="!dirty || saving" :data-tooltip="t('sharedModules.save')" :aria-label="t('sharedModules.save')" @click="save">
        <Loader2 v-if="saving" class="size-4 animate-spin" /><Save v-else class="size-4" />
      </Button>
    </template>

    <div class="flex size-full flex-col">
      <div v-if="error" class="flex items-center gap-3 p-4" role="alert">
        <p class="text-sm text-destructive">
          {{ error }}
        </p>
        <Button size="sm" variant="outline" @click="retry++">
          {{ t('moduleCatalog.retry') }}
        </Button>
      </div>
      <div v-if="conflict" class="flex items-center gap-3 border-b bg-destructive/10 p-2 text-sm" role="alert">
        {{ t('sharedModules.conflict') }}
        <Button size="sm" variant="outline" @click="retry++">
          {{ t('sharedModules.reload') }}
        </Button>
      </div>
      <SharedModuleSourceEditor
        v-if="document && sourceKind"
        :key="`${module}:${collection}:${identity}:${canEdit}`"
        v-model="source"
        :source-kind="sourceKind"
        :identity="`${module}:${identity}`"
        :readonly="!canEdit"
      />
      <textarea
        v-else-if="document"
        v-model="source"
        class="size-full flex-1 resize-none bg-[var(--editor-surface)] p-3 font-mono text-sm"
        :readonly="!canEdit"
        :aria-label="t('sharedModules.source')"
      />
    </div>
  </SourceDocumentEditorShell>
</template>
