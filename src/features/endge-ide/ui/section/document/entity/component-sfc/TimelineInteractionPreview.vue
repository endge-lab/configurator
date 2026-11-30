<script setup lang="ts">
import type { TimelineAppearanceOutline, TimelineInteractionAppearance } from '@endge/core'
import type { CSSProperties } from 'vue'
import { MousePointer2 } from 'lucide-vue-next'
import { computed } from 'vue'

const props = defineProps<{
  label: string
  group?: Exclude<TimelineInteractionAppearance['groupHover'], false | undefined>
}>()
const times = ['08:00', '09:00', '10:00', '11:00', '12:00']
const rows = [
  { id: 'A01', start: '9%', width: '34%', color: 'bg-sky-600/65' },
  { id: 'A02', start: '20%', width: '52%', color: 'bg-blue-600' },
  { id: 'A03', start: '7%', width: '29%', color: 'bg-teal-600/65' },
] as const
const source = computed(() => props.group?.source ?? 'labels')
const target = computed(() => props.group?.target ?? 'row')

function outlineStyle(outline?: TimelineAppearanceOutline): CSSProperties | undefined {
  if (outline) {
    return {
      borderColor: outline.color ?? '#2563eb',
      borderWidth: `${outline.width ?? 1.5}px`,
      borderStyle: outline.dash ? 'dashed' : 'solid',
      borderRadius: `${outline.radius ?? 0}px`,
    }
  }
}
</script>

<template>
  <div
    role="group" :aria-label="label"
    class="min-w-0 overflow-hidden rounded-md border bg-background [--sample-label-width:3.5rem]"
  >
    <div class="grid grid-cols-[var(--sample-label-width)_1fr] border-b bg-muted/40">
      <div class="border-r" aria-hidden="true" />
      <div class="grid grid-cols-5 text-[10px] font-medium tabular-nums text-muted-foreground sm:text-xs">
        <span v-for="time in times" :key="time" class="border-r px-1 py-2 text-center last:border-r-0">{{ time }}</span>
      </div>
    </div>
    <div
      v-for="(row, index) in rows" :key="row.id"
      class="relative isolate grid grid-cols-[var(--sample-label-width)_minmax(0,1fr)] border-b last:border-b-0"
    >
      <div
        v-if="index === 1 && group"
        class="pointer-events-none absolute inset-y-0"
        :class="{
          'left-0 w-[var(--sample-label-width)]': target === 'labels',
          'left-[var(--sample-label-width)] right-0': target === 'chart',
          'inset-x-0': target === 'row',
        }"
      >
        <div class="absolute inset-0" :style="{ background: group.fill, opacity: group.opacity }" />
        <div v-if="group.outline" class="absolute inset-0 z-10" :style="outlineStyle(group.outline)" />
      </div>
      <div
        class="relative flex min-w-0 items-center justify-center border-r text-xs font-medium text-muted-foreground"
        :style="{ color: index === 1 && target !== 'chart' ? group?.color : undefined }"
      >
        {{ row.id }}
        <MousePointer2
          v-if="index === 1 && group && source === 'labels'"
          class="pointer-events-none absolute right-0.5 bottom-1.5 size-3 fill-background text-primary"
          aria-hidden="true"
        />
      </div>
      <div class="relative h-13 min-w-0 sm:h-14">
        <div class="pointer-events-none absolute inset-0 grid grid-cols-5" aria-hidden="true">
          <span v-for="time in times" :key="time" class="border-r border-border/70 last:border-r-0" />
        </div>
        <div
          class="absolute top-1/2 h-7 min-w-0 -translate-y-1/2"
          :style="{ left: row.start, width: row.width }"
        >
          <slot name="task" :row="index" :color="row.color">
            <div class="h-full rounded-sm border border-foreground/10" :class="row.color" />
          </slot>
          <div
            v-if="index === 1 && group && source === 'tasks'"
            class="pointer-events-none absolute -inset-1 z-10 rounded border border-dashed border-primary"
          >
            <MousePointer2 class="absolute right-0 -bottom-1 size-3.5 fill-background text-primary" aria-hidden="true" />
          </div>
        </div>
        <slot v-if="index === 2" name="destination" />
        <MousePointer2
          v-if="index === 1 && group && source === 'row'"
          class="pointer-events-none absolute right-[15%] bottom-2 size-3.5 fill-background text-primary"
          aria-hidden="true"
        />
      </div>
      <div
        v-if="index === 1 && group && source !== 'tasks'"
        class="pointer-events-none absolute inset-y-0 z-10 border border-dashed border-primary"
        :class="source === 'labels' ? 'left-0 w-[var(--sample-label-width)]' : 'inset-x-0'"
      />
    </div>
  </div>
</template>
