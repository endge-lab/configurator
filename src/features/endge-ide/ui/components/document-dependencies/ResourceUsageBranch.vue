<script setup lang="ts">
import type { UsageBranch, UsageDocument, UsageLocation } from '@/features/endge-ide/services/document-dependencies/resource-usage.types'

import { ChevronRight } from 'lucide-vue-next'
import { computed, ref } from 'vue'

import { getIconComponent } from '@/components/layouts/grid/icons'
import { getProgramDocumentPresentation } from '@/features/document-presentation/tools/resolve-document-presentation'

defineOptions({ name: 'ResourceUsageBranch' })

const props = defineProps<{
  branch: UsageBranch
  depth: number
}>()
const emit = defineEmits<{
  openDocument: [document: UsageDocument]
  openLocation: [location: UsageLocation]
}>()

const expanded = ref(false)
const visibleLocations = ref(50)
const hasChildren = computed(() => props.branch.children.length > 0 || props.branch.locations.length > 0)
const presentation = computed(() => getProgramDocumentPresentation(props.branch.document.type))
const icon = computed(() => getIconComponent(presentation.value.icon))
</script>

<template>
  <div>
    <div
      class="flex min-w-0 items-center gap-1 rounded-sm pr-2 hover:bg-muted/50"
      :style="{ paddingInlineStart: `${depth * 14 + 6}px` }"
    >
      <button
        v-if="hasChildren"
        type="button"
        class="flex size-6 shrink-0 items-center justify-center rounded-sm hover:bg-muted focus-visible:outline-primary"
        :aria-expanded="expanded"
        :aria-label="branch.label"
        @click="expanded = !expanded"
      >
        <ChevronRight class="size-3.5 text-muted-foreground" :class="{ 'rotate-90': expanded }" />
      </button>
      <span v-else class="size-6 shrink-0" />
      <button
        type="button"
        class="flex min-h-8 min-w-0 flex-1 items-center gap-1.5 overflow-hidden text-left focus-visible:outline-primary"
        @click="emit('openDocument', branch.document)"
      >
        <component :is="icon" class="size-4 shrink-0" :class="presentation.colorClass" />
        <span class="min-w-0">
          <span class="block truncate text-xs text-foreground" :data-tooltip="branch.label">{{ branch.label }}</span>
          <span v-if="branch.aliases.length" class="block truncate text-[10px] text-muted-foreground" :data-tooltip="branch.aliases.join(', ')">
            {{ $t('resourceDependencies.attached', { aliases: branch.aliases.join(', ') }) }}
          </span>
        </span>
      </button>
    </div>

    <template v-if="expanded">
      <button
        v-for="location in branch.locations.slice(0, visibleLocations)"
        :key="`${location.offset}:${location.symbol}`"
        type="button"
        class="flex w-full min-w-0 items-start gap-2 rounded-sm py-1 pr-2 text-left hover:bg-muted/50 focus-visible:outline-primary"
        :style="{ paddingInlineStart: `${depth * 14 + 32}px` }"
        :data-tooltip="location.preview" :aria-label="location.preview"
        @click="emit('openLocation', location)"
      >
        <span class="shrink-0 font-mono text-[10px] tabular-nums text-primary">{{ location.line }}:{{ location.column }}</span>
        <span class="min-w-0">
          <code class="block truncate text-[11px] text-foreground">{{ location.preview }}</code>
          <span class="block truncate text-[10px] text-muted-foreground">
            {{ location.symbol }}
            <template v-if="location.conditional"> {{ $t('resourceDependencies.conditional') }}</template>
          </span>
        </span>
      </button>
      <button
        v-if="visibleLocations < branch.locations.length"
        type="button"
        class="min-h-7 text-left text-[11px] text-primary hover:underline focus-visible:outline-primary"
        :style="{ paddingInlineStart: `${depth * 14 + 32}px` }"
        @click="visibleLocations += 50"
      >
        {{ $t('resourceDependencies.more', { count: branch.locations.length - visibleLocations }) }}
      </button>
      <ResourceUsageBranch
        v-for="child in branch.children"
        :key="child.id"
        :branch="child"
        :depth="depth + 1"
        @open-document="emit('openDocument', $event)"
        @open-location="emit('openLocation', $event)"
      />
    </template>
  </div>
</template>
