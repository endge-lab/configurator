<script setup lang="ts">
import type { ResourceUsageState, ResourceUsageTarget } from '@/features/endge-ide/services/document-dependencies/resource-usage-session'
import type { ResourceUsageResult, UsageDocument, UsageLocation } from '@/features/endge-ide/services/document-dependencies/resource-usage.types'

import { ArrowDownToLine, ArrowUpFromLine, LoaderCircle, TriangleAlert } from 'lucide-vue-next'
import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue'

import { getIconComponent } from '@/components/layouts/grid/icons'
import { getDomainDocumentPresentation } from '@/features/document-presentation/tools/resolve-document-presentation'

import { ResourceUsageSession } from '@/features/endge-ide/services/document-dependencies/resource-usage-session'
import { dictionaryEntryAt, dictionaryLookupKey } from '@/features/endge-ide/services/document-dependencies/resource-usage.types'
import ResourceUsageBranch from './ResourceUsageBranch.vue'

const props = defineProps<ResourceUsageTarget & { cursor?: number | null }>()
const state = shallowRef<ResourceUsageState>({ status: 'pending' })
const result = shallowRef<ResourceUsageResult>()
const session = new ResourceUsageSession(() => props, (next) => {
  state.value = next
  if (next.status === 'ready') {
    result.value = next.result
  }
})
const usedByOpen = ref(true)
const dependenciesOpen = ref(false)
const dictionary = computed(() => props.type === 'i18n-bundles')
const presentation = computed(() => getDomainDocumentPresentation(props.type))
const icon = computed(() => getIconComponent(presentation.value.icon))
const entry = computed(() => props.cursor != null && state.value.status === 'ready'
  ? dictionaryEntryAt(state.value.result.entries, props.cursor)
  : undefined)
const selectedBranches = computed(() => entry.value
  ? result.value?.byKey.get(dictionaryLookupKey(entry.value.locale, entry.value.path)) ?? []
  : [])

watch(() => [props.identity, props.label, props.source, props.active], () => session.refresh())
onBeforeUnmount(() => session.dispose())

function openDocument(document: UsageDocument): void {
  session.openDocument(document)
}

function openLocation(location: UsageLocation): void {
  session.open(location)
}
</script>

<template>
  <section
    class="flex h-full min-h-0 min-w-0 flex-col border-l border-border/55 bg-background"
    :aria-label="$t('resourceDependencies.panel')"
    :aria-busy="state.status === 'pending'"
  >
    <div class="flex min-h-10 shrink-0 items-center gap-2 border-l-2 border-primary/60 bg-primary/5 px-3 py-1.5">
      <component :is="icon" class="size-4 shrink-0" :class="presentation.colorClass" />
      <span class="min-w-0 flex-1 truncate text-xs font-medium" :data-tooltip="label">{{ label }}</span>
      <span v-if="state.status === 'pending'" class="flex shrink-0 items-center gap-1.5 text-[10px] text-muted-foreground" role="status">
        <LoaderCircle class="size-3 animate-spin motion-reduce:animate-none" />
        {{ $t('resourceDependencies.calculating') }}
      </span>
    </div>

    <div v-if="state.status === 'error'" class="flex shrink-0 items-center gap-2 px-3 py-2 text-xs text-muted-foreground" role="alert">
      <TriangleAlert class="size-3.5 shrink-0 text-amber-500" />
      <span>{{ $t('resourceDependencies.failed') }}</span>
      <button type="button" class="text-primary underline underline-offset-2" @click="session.refresh(0)">
        {{ $t('resourceDependencies.retry') }}
      </button>
    </div>
    <div v-else-if="result?.sourceInvalid || result?.skipped" class="flex shrink-0 items-center gap-2 px-3 py-1.5 text-[10px] text-muted-foreground">
      <TriangleAlert class="size-3.5 shrink-0 text-amber-500" />
      {{ result?.sourceInvalid
        ? $t('resourceDependencies.incompleteSource')
        : $t('resourceDependencies.skipped', { count: result?.skipped }) }}
    </div>

    <div class="min-h-0 flex-1 overflow-auto py-1">
      <button
        type="button"
        class="flex min-h-8 w-full items-center gap-2 px-3 text-left text-xs hover:bg-muted/50 focus-visible:outline-primary"
        :aria-expanded="usedByOpen"
        @click="usedByOpen = !usedByOpen"
      >
        <ArrowUpFromLine class="size-3.5 text-fuchsia-400" />
        {{ $t('resourceDependencies.usedBy') }}
      </button>
      <template v-if="usedByOpen">
        <ResourceUsageBranch
          v-for="branch in result?.branches ?? []"
          :key="branch.id"
          :branch="branch"
          :depth="0"
          @open-document="openDocument"
          @open-location="openLocation"
        />
        <p v-if="state.status === 'ready' && !result?.branches.length" class="px-3 py-2 text-[11px] text-muted-foreground">
          {{ $t('resourceDependencies.empty') }}
        </p>
      </template>
      <button
        type="button"
        class="flex min-h-8 w-full items-center gap-2 px-3 text-left text-xs hover:bg-muted/50 focus-visible:outline-primary"
        :aria-expanded="dependenciesOpen"
        @click="dependenciesOpen = !dependenciesOpen"
      >
        <ArrowDownToLine class="size-3.5 text-sky-400" />
        {{ $t('resourceDependencies.dependencies') }}
      </button>
      <p v-if="dependenciesOpen" class="px-3 py-2 text-[11px] text-muted-foreground">
        {{ $t('uiText.noExternalDependenciesd19b0e67') }}
      </p>
    </div>

    <div v-if="dictionary" class="flex max-h-[47%] min-h-0 shrink-0 flex-col border-t border-border/70">
      <div class="flex shrink-0 items-center gap-2 px-3 py-2 text-xs">
        <span class="shrink-0 font-medium">{{ $t('resourceDependencies.keyUsage') }}</span>
        <code v-if="entry" class="min-w-0 truncate text-[11px] text-primary" :data-tooltip="entry.path">{{ entry.path }}</code>
        <span v-if="entry" class="shrink-0 text-[10px] text-muted-foreground">{{ entry.locale }}</span>
      </div>
      <div class="min-h-0 overflow-auto pb-1">
        <ResourceUsageBranch
          v-for="branch in selectedBranches"
          :key="`${entry?.locale}:${entry?.path}:${branch.id}`"
          :branch="branch"
          :depth="0"
          @open-document="openDocument"
          @open-location="openLocation"
        />
        <p v-if="!selectedBranches.length" class="px-3 pb-1.5 text-[11px] text-muted-foreground">
          {{ entry ? $t('resourceDependencies.noKeyUsage') : $t('resourceDependencies.placeCaret') }}
        </p>
      </div>
    </div>
  </section>
</template>
