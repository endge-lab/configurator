<script setup lang="ts">
import type { CatalogModuleCard, CatalogModuleDetail, SharedModuleState } from '@/features/endge-ide/adapters/backend/ServiceBackendModulesHttp_Adapter'
import { Endge } from '@endge/core'
import { Archive, Check, FolderTree, History, Info, Loader2 } from 'lucide-vue-next'
import { computed, ref, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { toast } from 'vue-sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'
import { useConfiguratorSession } from '@/features/configurator-session/ui/configurator-session-context'
import { EndgeIDE } from '@/features/endge-ide/EndgeIDE'
import { useEndgeIDEContext } from '@/features/endge-ide/services/context/use-endge-ide-context'
import { buildModuleUsageTree } from '@/features/endge-ide/services/shared-modules/module-usage-tree'
import { loadSharedModuleState } from '@/features/endge-ide/services/shared-modules/shared-module-visuals'
import SettingsNavigationPanel from '@/features/endge-ide/ui/components/settings/SettingsNavigationPanel.vue'
import SourceDocumentEditorShell from '@/features/endge-ide/ui/components/source-document-editor/SourceDocumentEditorShell.vue'
import { useSmartTabSelection, useSmartTabViewState } from '@/features/endge-ide/ui/smart-tabs'
import ModuleHistorySection from './ModuleHistorySection.vue'
import ModuleStructureSection from './ModuleStructureSection.vue'
import { useModuleUsage } from './use-module-usage'

// Вкладка модуля: «Основное» (название и описание), «Структура», «История»
// (ревизии, коммиты и откат). Использование — штатная панель зависимостей справа,
// подключение к Workspace — контекстное меню модуля в дереве домена.
const props = defineProps<{ identity: string }>()
const { t } = useI18n()
const { state: sessionState } = useConfiguratorSession()
const canPublish = computed(() => sessionState.value.status === 'authenticated' && sessionState.value.session.platformAdmin)
const catalog = EndgeIDE.moduleCatalog
const context = useEndgeIDEContext()
const entry = shallowRef<CatalogModuleDetail & Partial<CatalogModuleCard>>()
const state = shallowRef<SharedModuleState>()
const error = ref('')
const retry = ref(0)
const name = ref('')
const description = ref('')
const saving = ref(false)

const activeSection = useSmartTabSelection('module.section', 'general', ['general', 'structure', 'history'] as const)
const sidebarWidth = useSmartTabViewState<number>('module.navigation-width', { defaultValue: () => 192, validate: value => typeof value === 'number' })
const sections = computed(() => [
  { id: 'general' as const, label: t('sharedModules.sections.general'), icon: Info },
  { id: 'structure' as const, label: t('sharedModules.sections.structure'), icon: FolderTree },
  { id: 'history' as const, label: t('sharedModules.sections.history'), icon: History },
])

const usage = computed(() => useModuleUsage(props.identity))
const panelVisible = ref(false)
const usageTree = computed(() => buildModuleUsageTree(
  { identity: props.identity, name: entry.value?.name ?? props.identity },
  usage.value.items.value,
  entry.value?.exports ?? [],
))
const archived = computed(() => Boolean((entry.value as { deletedAt?: string | null } | undefined)?.deletedAt) || state.value?.archived === true)
const canEdit = computed(() => canPublish.value && !archived.value)
const dirty = computed(() => !!entry.value && (name.value.trim() !== entry.value.name || description.value.trim() !== (entry.value.description ?? '')))

watch([() => props.identity, retry, canPublish], async ([identity], _previous, onCleanup) => {
  const request = new AbortController()
  onCleanup(() => request.abort())
  error.value = ''
  try {
    const detail = await catalog.transport.detail(identity, request.signal)
    const loadedState = canPublish.value ? await loadSharedModuleState(catalog.transport, identity, request.signal) : undefined
    if (!request.signal.aborted) {
      entry.value = detail
      state.value = loadedState
    }
  }
  catch (cause) {
    if (!request.signal.aborted) {
      error.value = cause instanceof Error ? cause.message : String(cause)
    }
  }
}, { immediate: true })

watch(entry, (value) => {
  name.value = value?.name ?? ''
  description.value = value?.description ?? ''
})

watch([panelVisible, () => props.identity], ([visible]) => {
  if (visible) {
    void usage.value.reload()
  }
}, { immediate: true })

// Любое изменение модуля сразу живое: вкладка перечитывает состояние, а
// подписанное текущее рабочее пространство — домен.
function onChanged(): void {
  retry.value++
  if (Endge.domain.sharedModules.isConnected(props.identity)) {
    void context.reloadCurrentContext()
  }
}

async function saveMetadata(): Promise<void> {
  const value = entry.value
  if (!value || !dirty.value || !name.value.trim() || saving.value) {
    return
  }
  saving.value = true
  try {
    const updated = await catalog.edit({ ...value, name: name.value.trim(), description: description.value.trim() })
    entry.value = { ...value, ...updated }
    EndgeIDE.tabs.openCatalogModule(entry.value as CatalogModuleDetail, false)
    toast.success(t('sharedModules.metadataSaved'))
  }
  catch (cause) {
    toast.error(t('sharedModules.actionFailed'), { description: cause instanceof Error ? cause.message : String(cause) })
  }
  finally {
    saving.value = false
  }
}
</script>

<template>
  <SourceDocumentEditorShell
    :identity="identity"
    :display-name="entry?.name"
    :dependency-tree="usageTree"
    @dependencies-visible-change="panelVisible = $event"
  >
    <SettingsNavigationPanel
      v-model="activeSection"
      v-model:sidebar-width="sidebarWidth"
      :default-sidebar-width="192"
      :separator-label="t('sharedModules.resizeNavigation')"
      class="h-full min-w-0 rounded-none border-0 shadow-none"
    >
      <template #navigation>
        <TabsList class="flex h-auto w-full flex-col items-stretch justify-start gap-1 rounded-none bg-transparent p-2">
          <TabsTrigger
            v-for="section in sections"
            :key="section.id"
            :value="section.id"
            class="group h-8 w-full justify-start gap-2 rounded-md border-0 border-l-2 border-l-transparent px-2.5 text-left text-sm font-medium shadow-none data-[state=active]:border-l-primary data-[state=active]:bg-background data-[state=active]:text-foreground"
          >
            <component :is="section.icon" class="size-3.5 shrink-0 text-muted-foreground group-data-[state=active]:text-primary" />
            <span>{{ section.label }}</span>
          </TabsTrigger>
        </TabsList>
      </template>

      <div class="min-h-0 flex-1 overflow-auto p-3">
        <div v-if="error" class="flex items-center gap-2" role="alert">
          <p class="text-sm text-destructive">
            {{ error }}
          </p>
          <Button size="sm" variant="outline" @click="retry++">
            {{ t('moduleCatalog.retry') }}
          </Button>
        </div>
        <Loader2 v-else-if="!entry" class="size-4 animate-spin text-muted-foreground" :aria-label="t('moduleCatalog.loading')" role="status" />

        <form v-else-if="activeSection === 'general'" class="grid max-w-2xl gap-2" @submit.prevent="saveMetadata">
          <div class="flex items-center gap-1">
            <Input v-model="name" required maxlength="160" class="h-8 font-medium" :readonly="!canEdit" :aria-label="t('sharedModules.displayName')" :data-tooltip="entry.identity" />
            <Archive v-if="archived" class="size-4 shrink-0 text-amber-500" :data-tooltip="t('sharedModules.archivedStatus')" :aria-label="t('sharedModules.archivedShort')" />
            <Button v-if="canEdit" size="icon" type="submit" variant="ghost" class="h-8 w-8 shrink-0" :disabled="!dirty || saving || !name.trim()" :data-tooltip="t('sharedModules.save')" :aria-label="t('sharedModules.save')" data-testid="module-save-metadata">
              <Loader2 v-if="saving" class="size-4 animate-spin" />
              <Check v-else class="size-4" />
            </Button>
          </div>
          <Textarea v-model="description" maxlength="4000" :rows="4" :readonly="!canEdit" :placeholder="t('sharedModules.description')" :aria-label="t('sharedModules.description')" />
        </form>

        <ModuleStructureSection
          v-else-if="activeSection === 'structure'"
          :identity="identity"
          :name="entry.name"
          :state="state"
          :can-edit="canEdit"
          @changed="onChanged"
        />

        <ModuleHistorySection
          v-else-if="activeSection === 'history'"
          :identity="identity"
          :state="state"
          :versions="entry.versions"
          :can-edit="canEdit"
          @changed="onChanged"
        />
      </div>
    </SettingsNavigationPanel>
  </SourceDocumentEditorShell>
</template>
