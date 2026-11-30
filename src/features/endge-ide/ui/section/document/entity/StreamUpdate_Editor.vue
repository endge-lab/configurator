<script setup lang="ts">
import type { RStreamEditor } from '@/features/endge-ide/domain/entities/RStreamEditor'
import type { RUpdateEditor } from '@/features/endge-ide/domain/entities/RUpdateEditor'

import { Endge } from '@endge/core'
import { Code2, FileJson, Loader2, RotateCcw, Save, Settings2, TriangleAlert } from 'lucide-vue-next'
import { computed, nextTick, ref } from 'vue'
import { toast } from 'vue-sonner'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { EndgeIDE } from '@/features/endge-ide/EndgeIDE'
import { createEditorDiagnosticsEntityRef } from '@/features/endge-ide/services/diagnostics/editor-diagnostics-entity-ref'
import { collectGraphQLSchemaProblems } from '@/features/endge-ide/services/graphql-schema/graphql-schema-problems'
import { compilePreviewSource } from '@/features/endge-ide/services/source-preview/compile-preview-source'
import { useDiagnosticSourceLocation } from '@/features/endge-ide/tools/source-editor/use-diagnostic-source-location'
import EntityProblemsPanel from '@/features/endge-ide/ui/components/diagnostics/EntityProblemsPanel.vue'
import DocumentGeneralSettingsPanel from '@/features/endge-ide/ui/components/DocumentGeneralSettingsPanel.vue'
import GraphQLSchemaMenu from '@/features/endge-ide/ui/components/graphql-schema/GraphQLSchemaMenu.vue'
import DocumentIdentityInput from '@/features/endge-ide/ui/components/source-document-editor/DocumentIdentityInput.vue'
import DocumentIdField from '@/features/endge-ide/ui/components/source-document-editor/DocumentIdField.vue'
import SourceDocumentEditorShell from '@/features/endge-ide/ui/components/source-document-editor/SourceDocumentEditorShell.vue'
import SourceFormatButton from '@/features/endge-ide/ui/components/source-document-editor/SourceFormatButton.vue'
import StreamSourceEditor from '@/features/endge-ide/ui/components/StreamSourceEditor.vue'
import UpdateSourceEditor from '@/features/endge-ide/ui/components/UpdateSourceEditor.vue'
import { useSmartTabSelection } from '@/features/endge-ide/ui/smart-tabs'

const props = defineProps<{
  sourceKind: 'stream' | 'update'
  title: string
}>()
type EditorModel = RStreamEditor | RUpdateEditor
const editor = computed(() => EndgeIDE.tabs.documentEditorModel.value as EditorModel | null)
const activeTab = useSmartTabSelection(
  `editor.${props.sourceKind}.active-tab`,
  'source',
  ['general', 'source', 'artifact', 'diagnostics'] as const,
)
const sourceEditorRef = ref<{ formatDocument: () => Promise<void>, focusOffset?: (offset: number) => void } | null>(null)
useDiagnosticSourceLocation(kind => kind === props.sourceKind, editor, async (offset) => {
  activeTab.value = 'source'
  await nextTick()
  sourceEditorRef.value?.focusOffset?.(offset)
})

const compiled = computed(() => editor.value
  ? compilePreviewSource(props.sourceKind, editor.value.source)
  : null)
const artifactJson = computed(() => JSON.stringify(compiled.value?.artifact ?? null, null, 2))
const diagnosticsEntityRef = computed(() => createEditorDiagnosticsEntityRef(props.sourceKind, editor.value))
// Маркеры схемы GraphQL (graphqlSse) в панели «Диагностика».
const schemaProblems = computed(() => props.sourceKind === 'stream' && editor.value
  ? collectGraphQLSchemaProblems(EndgeIDE.graphqlSchema, Endge.source, 'stream', editor.value.source)
  : [])
const sourceEditor = computed(() => props.sourceKind === 'stream' ? StreamSourceEditor : UpdateSourceEditor)
const ownerStore = computed(() =>
  props.sourceKind === 'update'
    ? (editor.value as RUpdateEditor | null)?.storeIdentity ?? ''
    : '',
)

function updateSource(value: string): void {
  editor.value?.applySourceText(value)
}

function resetSource(): void {
  editor.value?.applySourceText(Endge.source.createDefault(props.sourceKind))
}

async function save(): Promise<void> {
  const current = editor.value
  if (!current) {
    return
  }
  current.identity = current.identity.trim()
  current.name = current.name.trim() || current.identity
  if (!current.identity) {
    toast.error(`Identity ${props.title} не может быть пустым`)
    activeTab.value = 'general'
    return
  }
  await EndgeIDE.tabs.save()
}
</script>

<template>
  <SourceDocumentEditorShell
    v-if="editor"
    :document-id="editor.id"
    :identity="editor.identity"
    :display-name="editor.name"
    :document-type="sourceKind"
    :dependency-source="editor.source"
    :dependency-draft="editor"
  >
    <template #center>
      <div class="flex items-center gap-1">
        <Button size="icon" variant="ghost" class="h-7 w-7" aria-label="Основное" @click="activeTab = 'general'">
          <Settings2 class="size-4" />
        </Button>
        <Button size="icon" variant="ghost" class="h-7 w-7" aria-label="Source" @click="activeTab = 'source'">
          <Code2 class="size-4" />
        </Button>
        <Button size="icon" variant="ghost" class="h-7 w-7" aria-label="Артефакт" @click="activeTab = 'artifact'">
          <FileJson class="size-4" />
        </Button>
        <Button size="icon" variant="ghost" class="h-7 w-7" aria-label="Диагностика" @click="activeTab = 'diagnostics'">
          <TriangleAlert class="size-4" />
        </Button>
        <Button size="icon" variant="ghost" class="h-7 w-7" :disabled="EndgeIDE.busy.value" aria-label="Сохранить" @click="save">
          <Loader2 v-if="EndgeIDE.busy.value" class="size-4 animate-spin" />
          <Save v-else class="size-4" />
        </Button>
      </div>
    </template>
    <template #right>
      <div class="flex items-center gap-1">
        <GraphQLSchemaMenu
          v-if="sourceKind === 'stream' && activeTab === 'source'"
          source-kind="stream"
          :source="editor.source"
        />
        <SourceFormatButton v-if="activeTab === 'source'" @click="sourceEditorRef?.formatDocument()" />
        <Button size="icon" variant="ghost" class="h-7 w-7" aria-label="Сбросить source" @click="resetSource">
          <RotateCcw class="size-4" />
        </Button>
      </div>
    </template>

    <div class="min-h-0 flex-1 overflow-hidden">
      <DocumentGeneralSettingsPanel v-if="activeTab === 'general'">
        <div class="max-w-xl space-y-5">
          <DocumentIdField :document-id="editor.id" />
          <div class="space-y-2">
            <Label>{{ $t('uiText.name3de49828') }}</Label>
            <Input v-model="editor.name" :placeholder="title" />
          </div>
          <div class="space-y-2">
            <Label>{{ $t('uiText.identity7e5a975b') }}</Label>
            <DocumentIdentityInput v-model="editor.identity" spellcheck="false" />
          </div>
          <div v-if="sourceKind === 'update'" class="space-y-2">
            <Label>{{ $t('uiText.text372b1514') }}</Label>
            <Input :model-value="ownerStore" disabled />
            <p class="text-xs text-muted-foreground">
              {{ $t('uiText.ownershipIsSetDuringCreationAndCanno85b4d857') }}
            </p>
          </div>
        </div>
      </DocumentGeneralSettingsPanel>
      <component
        :is="sourceEditor"
        v-else-if="activeTab === 'source'"
        ref="sourceEditorRef"
        :model-value="editor.source"
        v-bind="sourceKind === 'update' ? { ownerIdentity: editor.identity } : {}"
        @update:model-value="updateSource"
      />
      <pre v-else-if="activeTab === 'artifact'" class="h-full overflow-auto bg-muted/30 p-4 text-xs">{{ artifactJson }}</pre>
      <EntityProblemsPanel
        v-else-if="diagnosticsEntityRef"
        :entity-ref="diagnosticsEntityRef"
        :authoring-diagnostics="schemaProblems"
        class="h-full"
      />
    </div>
  </SourceDocumentEditorShell>
</template>
