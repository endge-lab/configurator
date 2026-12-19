<script setup lang="ts">
import type { CatalogModuleDetail, SharedModuleCommit, SharedModuleDiff, SharedModuleRevision, SharedModuleState } from '@/features/endge-ide/adapters/backend/ServiceBackendModulesHttp_Adapter'
import { ChevronDown, ChevronRight, CircleCheck, CircleDot, GitCommitHorizontal, GitCompare, Loader2, Plus, RotateCcw } from 'lucide-vue-next'
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { toast } from 'vue-sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { EndgeIDE } from '@/features/endge-ide/EndgeIDE'
import ModuleFormDialog from './ModuleFormDialog.vue'
import ModuleRevisionList from './ModuleRevisionList.vue'
import ModuleVersionDialog from './ModuleVersionDialog.vue'

// История модуля по образцу истории рабочего пространства. Каждое изменение
// сразу видно подписчикам и записывается ревизией; коммит лишь называет точку
// истории. Любую ревизию или коммит можно вернуть — откат тоже попадает в историю.
const props = defineProps<{ identity: string, state?: SharedModuleState, versions: CatalogModuleDetail['versions'], canEdit: boolean }>()
const emit = defineEmits<{ changed: [] }>()
const { t } = useI18n()
const catalog = EndgeIDE.moduleCatalog
const transport = catalog.transport
const changeSequence = computed(() => props.state?.changeSequence)
const message = ref('')
const committing = ref(false)
const addingVersion = ref(false)
const commits = ref<SharedModuleCommit[]>([])
const pending = ref<SharedModuleRevision[]>([])
const expanded = ref<Record<string, SharedModuleRevision[] | undefined>>({})
const loading = ref(false)
const error = ref('')
const diff = ref<SharedModuleDiff>()
const confirming = ref<SharedModuleCommit>()
const restoring = ref(false)

function failed(cause: unknown): void {
  toast.error(t('sharedModules.actionFailed'), { description: cause instanceof Error ? cause.message : String(cause) })
}

async function load(): Promise<void> {
  loading.value = true
  error.value = ''
  try {
    commits.value = (await transport.commits(props.identity)).items
    const last = commits.value[0]?.changeSequence ?? 0
    pending.value = props.canEdit ? (await transport.revisions(props.identity, { after: last })).items : []
    expanded.value = {}
  }
  catch (cause) {
    error.value = cause instanceof Error ? cause.message : String(cause)
  }
  finally {
    loading.value = false
  }
}
watch(() => [props.identity, changeSequence.value], () => void load(), { immediate: true })

// Изменения коммита — ревизии между ним и предыдущим коммитом.
async function toggle(commit: SharedModuleCommit, index: number): Promise<void> {
  if (expanded.value[commit.id]) {
    expanded.value = { ...expanded.value, [commit.id]: undefined }
    return
  }
  try {
    const after = commits.value[index + 1]?.changeSequence ?? 0
    const items = (await transport.revisions(props.identity, { after, upTo: commit.changeSequence })).items
    expanded.value = { ...expanded.value, [commit.id]: items }
  }
  catch (cause) {
    failed(cause)
  }
}

async function createCommit(): Promise<void> {
  const value = props.state
  if (!value || committing.value || !message.value.trim()) {
    return
  }
  committing.value = true
  try {
    const result = await transport.commit(props.identity, value.changeSequence, message.value)
    toast.success(result.created ? t('sharedModules.committed', { sequence: result.sequence }) : t('sharedModules.nothingToCommit'))
    message.value = ''
    if (result.created) {
      await load()
    }
  }
  catch (cause) {
    failed(cause)
  }
  finally {
    committing.value = false
  }
}

async function restoreRevision(revision: SharedModuleRevision): Promise<void> {
  if (changeSequence.value === undefined || restoring.value) {
    return
  }
  restoring.value = true
  try {
    await transport.restoreRevision(props.identity, revision.id, changeSequence.value)
    toast.success(t('sharedModules.revisionRestored', { name: revision.displayName || revision.identity }))
    emit('changed')
  }
  catch (cause) {
    failed(cause)
  }
  finally {
    restoring.value = false
  }
}

async function showDiff(value: SharedModuleCommit): Promise<void> {
  try {
    diff.value = await transport.commitDiff(props.identity, value.id)
  }
  catch (cause) {
    failed(cause)
  }
}

async function restore(): Promise<void> {
  const target = confirming.value
  if (!target || changeSequence.value === undefined) {
    return
  }
  restoring.value = true
  try {
    await transport.restoreCommit(props.identity, target.id, changeSequence.value)
    toast.success(t('sharedModules.restored', { sequence: target.sequence }))
    confirming.value = undefined
    emit('changed')
  }
  catch (cause) {
    failed(cause)
  }
  finally {
    restoring.value = false
  }
}

const SEPARATOR = '·'
const OPERATION_LABELS = computed(() => ({ commit: t('sharedModules.operation.commit'), restore: t('sharedModules.operation.restore'), transfer: t('sharedModules.operation.transfer') }))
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
    <form v-if="canEdit && state" class="flex items-center gap-2" @submit.prevent="createCommit">
      <CircleDot
        class="size-4 shrink-0"
        :class="state.hasUncommittedChanges ? 'text-amber-500' : 'text-muted-foreground'"
        :data-tooltip="state.hasUncommittedChanges ? t('sharedModules.hasUncommitted') : t('sharedModules.allCommitted')"
      />
      <Input v-model="message" required class="h-8 flex-1" :placeholder="t('sharedModules.commitMessage')" :aria-label="t('sharedModules.commitMessage')" />
      <Button size="icon" type="submit" class="h-8 w-8" :disabled="committing || !message.trim()" :data-tooltip="t('sharedModules.commit')" :aria-label="t('sharedModules.commit')" data-testid="module-commit-create">
        <Loader2 v-if="committing" class="size-4 animate-spin" />
        <GitCommitHorizontal v-else class="size-4" />
      </Button>
    </form>

    <ModuleRevisionList v-if="pending.length" :items="pending" :can-edit="canEdit" :busy="restoring" data-testid="module-uncommitted" @restore="restoreRevision" />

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
      <template v-for="(commit, index) in commits" :key="commit.id">
        <li
          class="group flex h-8 items-center gap-2 rounded px-1 text-sm hover:bg-primary/10"
          :data-tooltip="`${OPERATION_LABELS[commit.operation]} ${SEPARATOR} ${commit.createdBy.displayName || commit.createdBy.username} ${SEPARATOR} ${new Date(commit.createdAt).toLocaleString()}`"
          data-testid="module-commit"
          :data-current="commit.current"
        >
          <button type="button" class="inline-flex size-4 shrink-0 items-center justify-center text-muted-foreground" :aria-expanded="!!expanded[commit.id]" :aria-label="t('sharedModules.showChanges')" :data-tooltip="t('sharedModules.showChanges')" data-testid="module-commit-toggle" @click="toggle(commit, index)">
            <ChevronDown v-if="expanded[commit.id]" class="size-3.5" />
            <ChevronRight v-else class="size-3.5" />
          </button>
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
        <li v-if="expanded[commit.id]">
          <ModuleRevisionList v-if="expanded[commit.id]!.length" :items="expanded[commit.id]!" :can-edit="canEdit" :busy="restoring" indent @restore="restoreRevision" />
          <p v-else class="pl-7 text-xs text-muted-foreground">
            {{ t('sharedModules.noRevisions') }}
          </p>
        </li>
      </template>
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
    <ModuleFormDialog v-if="addingVersion && state" mode="publish" :entry="{ ...state.module, versions }" @saved="addingVersion = false; emit('changed')" @close="addingVersion = false" />
  </section>
</template>
