<script setup lang="ts">
import type { RVocabsEditor } from '@/features/endge-ide/domain/entities/RVocabsEditor'

import { AuthInteractionRequiredError, Endge } from '@endge/core'
import {
  Code2,
  Database,
  FileJson,
  LayoutPanelTop,
  Loader2,
  RotateCcw,
  Save,
  Settings2,
  TriangleAlert,
} from 'lucide-vue-next'
import { computed, nextTick, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { toast } from 'vue-sonner'

import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'
import { Textarea } from '@/components/ui/textarea'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { EndgeIDE } from '@/features/endge-ide/EndgeIDE'
import { authorizeOidcProfile } from '@/features/endge-ide/services/auth/authorize-oidc-profile'
import { createEditorDiagnosticsEntityRef } from '@/features/endge-ide/services/diagnostics/editor-diagnostics-entity-ref'
import { compilePreviewSource } from '@/features/endge-ide/services/source-preview/compile-preview-source'
import EntityProblemsPanel from '@/features/endge-ide/ui/components/diagnostics/EntityProblemsPanel.vue'
import DocumentGeneralSettingsPanel from '@/features/endge-ide/ui/components/DocumentGeneralSettingsPanel.vue'
import DocumentIdentityInput from '@/features/endge-ide/ui/components/source-document-editor/DocumentIdentityInput.vue'
import DocumentIdField from '@/features/endge-ide/ui/components/source-document-editor/DocumentIdField.vue'
import SourceDocumentEditorShell from '@/features/endge-ide/ui/components/source-document-editor/SourceDocumentEditorShell.vue'
import SourceFormatButton from '@/features/endge-ide/ui/components/source-document-editor/SourceFormatButton.vue'
import VocabSourceEditor from '@/features/endge-ide/ui/components/VocabSourceEditor.vue'
import VocabSourceVisualEditor from '@/features/endge-ide/ui/components/VocabSourceVisualEditor.vue'
import { useSmartTabSelection } from '@/features/endge-ide/ui/smart-tabs'

interface SourceEditorHandle {
  formatDocument: () => Promise<void>
  focusOffset: (offset: number) => void
}
type VocabEditorTab = 'general' | 'form' | 'source' | 'artifact' | 'diagnostics'
const props = defineProps<{ tabContext?: { editor?: RVocabsEditor } }>()
const { t } = useI18n()

const tabButtons = computed(() => [
  { id: 'general', label: 'Общее', icon: Settings2 },
  { id: 'form', label: t('vocabEditor.tabForm'), icon: LayoutPanelTop },
  { id: 'source', label: 'Source', icon: Code2 },
  { id: 'artifact', label: 'Артефакт', icon: FileJson },
  { id: 'diagnostics', label: 'Диагностика', icon: TriangleAlert },
] as const)

const editor = computed<RVocabsEditor | null>(() => props.tabContext?.editor ?? null)
const activeTab = useSmartTabSelection(
  'editor.active-tab',
  'form',
  ['general', 'form', 'source', 'artifact', 'diagnostics'] as const,
)
const sourceEditorRef = ref<SourceEditorHandle | null>(null)
const loading = ref(false)
const activeModel = computed<boolean>({
  get: () => editor.value?.active !== false,
  set: (value) => {
    if (editor.value) {
      editor.value.active = value === true
    }
  },
})
const compiled = computed(() => editor.value ? compilePreviewSource('vocab', editor.value.source) : null)
const artifactJson = computed(() => JSON.stringify(compiled.value?.artifact ?? null, null, 2))
const canLoadVocab = computed(() => Boolean(compiled.value?.ok && compiled.value?.artifact?.provider))
const diagnosticsEntityRef = computed(() => createEditorDiagnosticsEntityRef('vocab', editor.value))

function selectTab(tab: VocabEditorTab): void {
  activeTab.value = tab
}

// Форма и Monaco меняют один Source текущего черновика.
function updateSource(value: string): void {
  editor.value?.applySourceText(value)
}

async function openSourceAt(offset: number): Promise<void> {
  activeTab.value = 'source'
  await nextTick()
  sourceEditorRef.value?.focusOffset(offset)
}

async function loadVocab(): Promise<void> {
  const current = editor.value
  if (!current || !canLoadVocab.value) {
    return
  }
  const vocab = Endge.domain.getVocab(current.id ?? current.identity)
  if (!vocab) {
    toast.error(t('vocabEditor.notFound'))
    return
  }

  loading.value = true
  try {
    // Проверяется актуальный Source черновика; authoring-загрузка не использует снимок runtime.
    current.updateSource(vocab)
    Endge.compiler.buildVocab(vocab)
    const docs = await Endge.vocabs.loadVocab(vocab.id ?? vocab.identity, {
      dataMode: 'live',
      throwOnError: true,
      network: 'full',
    })
    EndgeIDE.modals.openVocabJsonPreview({
      title: current.displayName || current.identity || 'Словарь',
      data: docs,
    })
    toast.success(t('vocabEditor.fullLoadDone'), {
      description: t('vocabEditor.itemsCount', { count: docs.length }),
    })
  }
  catch (error) {
    if (error instanceof AuthInteractionRequiredError) {
      toast.error(t('vocabEditor.authRequired'), {
        description: error.message,
        action: {
          label: t('vocabEditor.authorizeAndRetry'),
          onClick: () => void authorizeAndReload(error.profileIdentity),
        },
      })
    }
    else {
      toast.error(t('vocabEditor.fullLoadFailed'), {
        description: error instanceof Error ? error.message : String(error),
      })
    }
  }
  finally {
    loading.value = false
  }
}

async function authorizeAndReload(profileIdentity: string): Promise<void> {
  try {
    await authorizeOidcProfile(profileIdentity)
    await loadVocab()
  }
  catch (error) {
    toast.error(t('vocabEditor.authFailed'), {
      description: error instanceof Error ? error.message : String(error),
    })
  }
}

async function save(): Promise<void> {
  await EndgeIDE.tabs.save()
}
</script>

<template>
  <SourceDocumentEditorShell
    v-if="editor"
    :document-id="editor.id"
    :identity="editor.identity"
    :display-name="editor.displayName"
    document-type="vocabs"
    :dependency-source="editor.source"
    :dependency-draft="editor"
  >
    <template #center>
      <TooltipProvider>
        <div class="flex items-center rounded-md border bg-muted/40 p-0.5">
          <Tooltip v-for="tab in tabButtons" :key="tab.id">
            <TooltipTrigger as-child>
              <Button
                variant="ghost"
                size="icon"
                class="h-7 w-7"
                :class="activeTab === tab.id ? 'bg-editor-control shadow-sm' : 'text-muted-foreground'"
                :aria-label="tab.label"
                @click="selectTab(tab.id)"
              >
                <component :is="tab.icon" class="size-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>{{ tab.label }}</TooltipContent>
          </Tooltip>
        </div>

        <Separator orientation="vertical" class="mx-0.5 h-5" />
        <div class="flex items-center rounded-md border bg-muted/40 p-0.5">
          <Tooltip>
            <TooltipTrigger as-child>
              <Button
                variant="ghost"
                size="icon"
                class="h-7 w-7"
                :disabled="!canLoadVocab || loading"
                :aria-label="$t('vocabEditor.fullLoad')"
                @click="loadVocab"
              >
                <Loader2 v-if="loading" class="size-4 animate-spin" />
                <Database v-else class="size-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>{{ $t('uiText.fullLoadOfProviderAndFinalItems44f29de0') }}</TooltipContent>
          </Tooltip>
        </div>

        <Separator orientation="vertical" class="mx-0.5 h-5" />
        <div class="flex items-center rounded-md border bg-muted/40 p-0.5">
          <Tooltip>
            <TooltipTrigger as-child>
              <Button variant="ghost" size="icon" class="h-7 w-7" :disabled="EndgeIDE.busy.value" aria-label="Сохранить" @click="save">
                <Loader2 v-if="EndgeIDE.busy.value" class="size-4 animate-spin" />
                <Save v-else class="size-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>{{ $t('uiText.save4864057d') }}</TooltipContent>
          </Tooltip>
        </div>
      </TooltipProvider>
    </template>

    <template #right>
      <TooltipProvider v-if="activeTab === 'source'">
        <div class="flex items-center rounded-md border bg-muted/40 p-0.5">
          <SourceFormatButton @click="sourceEditorRef?.formatDocument()" />
          <Tooltip>
            <TooltipTrigger as-child>
              <Button variant="ghost" size="icon" class="h-7 w-7" aria-label="Сбросить source" @click="editor.resetSource()">
                <RotateCcw class="size-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>{{ $t('uiText.resetSourceC19e2677') }}</TooltipContent>
          </Tooltip>
        </div>
      </TooltipProvider>
    </template>

    <div class="flex h-full min-h-0 flex-1 flex-col overflow-hidden">
      <DocumentGeneralSettingsPanel v-if="activeTab === 'general'">
        <div class="max-w-2xl space-y-5">
          <DocumentIdField :document-id="editor.id" />
          <label class="flex items-center gap-2 text-sm font-medium">
            <Checkbox v-model:checked="activeModel" />
            {{ $t('uiText.active667904ef') }}
          </label>
          <div class="grid grid-cols-2 gap-4">
            <div class="space-y-2">
              <Label for="vocab-identity">{{ $t('uiText.identity7e5a975b') }}</Label>
              <DocumentIdentityInput id="vocab-identity" v-model="editor.identity" spellcheck="false" />
            </div>
            <div class="space-y-2">
              <Label for="vocab-name">{{ $t('uiText.name3de49828') }}</Label>
              <Input id="vocab-name" v-model="editor.displayName" />
            </div>
          </div>
          <div class="space-y-2">
            <Label for="vocab-description">{{ $t('uiText.descriptionF5441f6a') }}</Label>
            <Textarea id="vocab-description" v-model="editor.description" :rows="3" />
          </div>
          <div class="max-w-xs space-y-2">
            <Label for="vocab-source-version">{{ $t('uiText.sourceVersionb94adbb6') }}</Label>
            <Input id="vocab-source-version" :model-value="editor.sourceVersion" type="number" disabled />
          </div>
        </div>
      </DocumentGeneralSettingsPanel>
      <VocabSourceVisualEditor
        v-else-if="activeTab === 'form'"
        :source="editor.source"
        :identity="editor.identity"
        @update:source="updateSource"
        @open-source="openSourceAt"
      />
      <VocabSourceEditor
        v-else-if="activeTab === 'source'"
        ref="sourceEditorRef"
        :model-value="editor.source"
        @update:model-value="updateSource"
      />
      <pre v-else-if="activeTab === 'artifact'" class="h-full overflow-auto bg-muted/30 p-4 text-xs">{{ artifactJson }}</pre>
      <EntityProblemsPanel
        v-else-if="diagnosticsEntityRef"
        :entity-ref="diagnosticsEntityRef"
        :authoring-diagnostics="editor.diagnostics"
        class="min-h-0 flex-1"
      />
    </div>
  </SourceDocumentEditorShell>
</template>
