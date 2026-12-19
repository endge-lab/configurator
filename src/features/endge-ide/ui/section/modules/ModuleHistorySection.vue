<script setup lang="ts">
import type { CatalogModuleDetail, SharedModuleCommit, SharedModuleDiff, SharedModuleDraft } from '@/features/endge-ide/adapters/backend/ServiceBackendModulesHttp_Adapter'
import { Endge } from '@endge/core'
import { CircleCheck, CircleDot, GitCompare, Loader2, Plus, RotateCcw, Send } from 'lucide-vue-next'
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { toast } from 'vue-sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { EndgeIDE } from '@/features/endge-ide/EndgeIDE'
import { useEndgeIDEContext } from '@/features/endge-ide/services/context/use-endge-ide-context'
import { deliveredClosure } from '@/features/endge-ide/services/shared-modules/shared-module-actions'
import ModuleFormDialog from './ModuleFormDialog.vue'
import ModuleVersionDialog from './ModuleVersionDialog.vue'

// История публикаций модуля отдельно от истории Workspace. Восстановление
// публикует прежнее содержимое новым текущим коммитом; потребители увидят его
// при штатном обновлении домена, автономные бандлы сохраняют свои байты.
const props = defineProps<{ identity: string, draft?: SharedModuleDraft, versions: CatalogModuleDetail['versions'], canEdit: boolean }>()
const emit = defineEmits<{ changed: [] }>()
const { t } = useI18n()
const context = useEndgeIDEContext()
const catalog = EndgeIDE.moduleCatalog
const transport = catalog.transport
const draftSequence = computed(() => props.draft?.draftSequence)
const message = ref('')
const publishing = ref(false)
const addingVersion = ref(false)
const commits = ref<SharedModuleCommit[]>([])
const loading = ref(false)
const error = ref('')
const diff = ref<SharedModuleDiff>()
const confirming = ref<SharedModuleCommit>()
const restoring = ref(false)

async function load(): Promise<void> {
  loading.value = true
  error.value = ''
  try {
    commits.value = (await transport.commits(props.identity)).items
  }
  catch (cause) {
    error.value = cause instanceof Error ? cause.message : String(cause)
  }
  finally {
    loading.value = false
  }
}
watch(() => [props.identity, draftSequence.value], () => void load(), { immediate: true })

// Публикация черновика новым текущим коммитом; подписчики следуют за ним.
async function publish(): Promise<void> {
  const value = props.draft
  if (!value || publishing.value || !message.value.trim()) {
    return
  }
  publishing.value = true
  try {
    const result = await transport.publishCommit(props.identity, value.draftSequence, message.value, deliveredClosure(props.identity, value))
    toast.success(result.created ? t('sharedModules.published', { sequence: result.sequence }) : t('sharedModules.nothingToPublish'))
    message.value = ''
    emit('changed')
    if (Endge.domain.sharedModules.isConnected(props.identity)) {
      await context.reloadCurrentContext()
    }
  }
  catch (cause) {
    toast.error(t('sharedModules.actionFailed'), { description: cause instanceof Error ? cause.message : String(cause) })
  }
  finally {
    publishing.value = false
  }
}

async function showDiff(commit: SharedModuleCommit): Promise<void> {
  try {
    diff.value = await transport.commitDiff(props.identity, commit.id)
  }
  catch (cause) {
    toast.error(t('sharedModules.actionFailed'), { description: cause instanceof Error ? cause.message : String(cause) })
  }
}

async function restore(): Promise<void> {
  const commit = confirming.value
  if (!commit || draftSequence.value === undefined) {
    return
  }
  restoring.value = true
  try {
    await transport.restoreCommit(props.identity, commit.id, draftSequence.value)
    toast.success(t('sharedModules.restored', { sequence: commit.sequence }))
    confirming.value = undefined
    emit('changed')
  }
  catch (cause) {
    toast.error(t('sharedModules.actionFailed'), { description: cause instanceof Error ? cause.message : String(cause) })
  }
  finally {
    restoring.value = false
  }
}

const SEPARATOR = '·'
const OPERATION_LABELS = computed(() => ({ publish: t('sharedModules.operation.publish'), restore: t('sharedModules.operation.restore'), transfer: t('sharedModules.operation.transfer') }))
const CHANGE_LABELS = computed(() => ({ create: t('sharedModules.changeOperation.create'), update: t('sharedModules.changeOperation.update'), delete: t('sharedModules.changeOperation.delete') }))

function source(value: unknown): string {
  if (value && typeof value === 'object' && typeof (value as { source?: unknown }).source === 'string') {
    return (value as { source: string }).source
  }
  return value == null ? '' : JSON.stringify(value, null, 2)
}
</script>

<template>
  <section class="space-y-2">
    <form v-if="canEdit && draft" class="flex items-center gap-2" @submit.prevent="publish">
      <CircleDot
        class="size-4 shrink-0"
        :class="draft.hasUnpublishedChanges ? 'text-amber-500' : 'text-muted-foreground'"
        :data-tooltip="draft.hasUnpublishedChanges ? t('sharedModules.hasUnpublished') : t('sharedModules.upToDate')"
      />
      <Input v-model="message" required class="h-8 flex-1" :placeholder="t('sharedModules.commitMessage')" :aria-label="t('sharedModules.commitMessage')" />
      <Button size="icon" type="submit" class="h-8 w-8" :disabled="publishing || !message.trim()" :data-tooltip="t('sharedModules.publish')" :aria-label="t('sharedModules.publish')" data-testid="module-publish">
        <Loader2 v-if="publishing" class="size-4 animate-spin" />
        <Send v-else class="size-4" />
      </Button>
    </form>

    <p v-if="loading" class="flex items-center gap-2 text-sm text-muted-foreground" role="status">
      <Loader2 class="size-4 animate-spin" /> {{ t('moduleCatalog.loading') }}
    </p>
    <p v-else-if="error" class="text-sm text-destructive" role="alert">
      {{ error }}
    </p>
    <p v-else-if="!commits.length" class="text-sm text-muted-foreground" role="status">
      {{ t('sharedModules.noCommits') }}
    </p>
    <ol v-else>
      <li
        v-for="commit in commits"
        :key="commit.id"
        class="group flex h-8 items-center gap-2 rounded px-1 text-sm hover:bg-primary/10"
        :data-tooltip="`${OPERATION_LABELS[commit.operation]} ${SEPARATOR} ${commit.createdBy.displayName || commit.createdBy.username} ${SEPARATOR} ${new Date(commit.createdAt).toLocaleString()}`"
        data-testid="module-commit"
        :data-current="commit.current"
      >
        <code class="w-8 shrink-0 text-xs text-muted-foreground">#{{ commit.sequence }}</code>
        <span class="min-w-0 flex-1 truncate">{{ commit.message }}</span>
        <CircleCheck v-if="commit.current" class="size-4 shrink-0 text-emerald-500" :data-tooltip="t('sharedModules.currentCommit')" :aria-label="t('sharedModules.currentCommit')" />
        <Button size="icon" variant="ghost" class="h-7 w-7" :data-tooltip="t('sharedModules.changes')" :aria-label="t('sharedModules.changes')" @click="showDiff(commit)">
          <GitCompare class="size-4" />
        </Button>
        <Button v-if="canEdit && !commit.current" size="icon" variant="ghost" class="h-7 w-7" :data-tooltip="t('sharedModules.restore')" :aria-label="t('sharedModules.restore')" @click="confirming = commit">
          <RotateCcw class="size-4" />
        </Button>
      </li>
    </ol>

    <div v-if="confirming" class="rounded border border-amber-500/50 bg-amber-500/10 p-2 text-sm" role="alertdialog" :aria-label="t('sharedModules.restore')">
      <p>{{ t('sharedModules.restoreConfirm', { sequence: confirming.sequence }) }}</p>
      <div class="mt-2 flex gap-2">
        <Button size="sm" :disabled="restoring" @click="restore">
          {{ t('sharedModules.restore') }}
        </Button>
        <Button size="sm" variant="ghost" @click="confirming = undefined">
          {{ t('sharedModules.cancel') }}
        </Button>
      </div>
    </div>

    <section v-if="diff" class="space-y-2 rounded border p-2" :aria-label="t('sharedModules.changes')">
      <header class="flex items-center justify-between text-sm font-medium">
        {{ t('sharedModules.diffTitle', { sequence: diff.commit.sequence }) }}
        <Button size="sm" variant="ghost" @click="diff = undefined">
          {{ t('sharedModules.close') }}
        </Button>
      </header>
      <p v-if="!diff.entries.length" class="text-sm text-muted-foreground">
        {{ t('sharedModules.noChanges') }}
      </p>
      <details v-for="entry in diff.entries" :key="`${entry.kind}:${entry.type}:${entry.identity}`" class="rounded bg-muted/40 p-1 text-sm">
        <summary class="cursor-pointer">
          {{ CHANGE_LABELS[entry.operation] }} {{ SEPARATOR }} {{ entry.type ?? entry.kind }} {{ SEPARATOR }} <code>{{ entry.identity }}</code>
        </summary>
        <div class="grid gap-2 sm:grid-cols-2">
          <pre class="overflow-auto whitespace-pre-wrap rounded bg-background p-2 text-xs" :aria-label="t('sharedModules.before')">{{ source(entry.before) }}</pre>
          <pre class="overflow-auto whitespace-pre-wrap rounded bg-background p-2 text-xs" :aria-label="t('sharedModules.after')">{{ source(entry.after) }}</pre>
        </div>
      </details>
    </section>

    <details v-if="versions.length" class="text-sm">
      <summary class="cursor-pointer text-muted-foreground" :data-tooltip="t('sharedModules.legacyVersionsHint')">
        {{ t('sharedModules.legacyVersions') }}
      </summary>
      <div v-for="version in versions" :key="version.version" class="mt-1 flex items-center justify-between gap-2 rounded border px-2 py-1">
        <code class="break-all text-xs">{{ version.version }}</code>
        <ModuleVersionDialog :manifest="version.manifest" :archive-url="transport.archiveURL(version.manifest)" />
      </div>
      <Button v-if="canEdit" size="icon" variant="ghost" class="mt-1 h-7 w-7" :data-tooltip="t('moduleCatalog.addVersion')" :aria-label="t('moduleCatalog.addVersion')" @click="addingVersion = true">
        <Plus class="size-4" />
      </Button>
    </details>
    <ModuleFormDialog v-if="addingVersion && draft" mode="publish" :entry="{ ...draft.module, versions }" @saved="addingVersion = false; emit('changed')" @close="addingVersion = false" />
  </section>
</template>
