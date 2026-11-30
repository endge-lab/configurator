<script setup lang="ts">
import type { TimelineTooltipBlock } from '@endge/core'
import { useI18n } from 'vue-i18n'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import TimelineTooltipFillEditor from './TimelineTooltipFillEditor.vue'
import TimelineTooltipTextEditor from './TimelineTooltipTextEditor.vue'

const props = defineProps<{ value: TimelineTooltipBlock, bindings: Readonly<Record<string, unknown>>, depth?: number }>()
const emit = defineEmits<{ change: [value: TimelineTooltipBlock] }>()
const { t } = useI18n()

function split(direction: 'horizontal' | 'vertical') {
  if ((props.depth ?? 0) < 8) {
    emit('change', {
      layout: {
        type: 'split',
        direction,
        first: props.value,
        second: { layout: { type: 'content', content: { format: 'text', value: '' } } },
      },
    })
  }
}

function changeNumber(key: 'padding' | 'radius', event: Event): void {
  const value = (event.target as HTMLInputElement).valueAsNumber
  if (Number.isFinite(value)) {
    emit('change', { ...props.value, [key]: Math.min(96, Math.max(0, value)) })
  }
}
</script>

<template>
  <section class="grid min-w-0 gap-2 rounded-md border p-2.5">
    <div class="flex flex-wrap items-end gap-2">
      <label class="grid gap-1 text-xs">
        {{ t('timelineEditor.tooltips.padding') }}
        <Input class="h-8 w-16" type="number" min="0" max="96" :model-value="value.padding ?? 0" @change="changeNumber('padding', $event)" />
      </label>
      <label class="grid gap-1 text-xs">
        {{ t('timelineEditor.tooltips.radius') }}
        <Input class="h-8 w-16" type="number" min="0" max="96" :model-value="value.radius ?? 0" @change="changeNumber('radius', $event)" />
      </label>
      <label class="flex h-8 items-center gap-1.5 text-xs">
        <Checkbox :model-value="value.fill !== undefined" @update:model-value="emit('change', { ...value, fill: $event === true ? '#334155' : undefined })" />
        {{ t('timelineEditor.tooltips.fill') }}
      </label>
    </div>
    <TimelineTooltipFillEditor
      v-if="value.fill !== undefined"
      :fill="value.fill" :opacity="value.opacity"
      @fill="emit('change', { ...value, fill: $event })" @opacity="emit('change', { ...value, opacity: $event })"
    />
    <template v-if="value.layout.type === 'content'">
      <TimelineTooltipTextEditor :value="value.layout.content" :bindings="bindings" allow-format @change="emit('change', { ...value, layout: { type: 'content', content: $event } })" />
      <div v-if="(depth ?? 0) < 8" class="flex flex-wrap gap-1">
        <Button size="sm" variant="ghost" @click="split('horizontal')">
          {{ t('timelineEditor.tooltips.splitHorizontal') }}
        </Button>
        <Button size="sm" variant="ghost" @click="split('vertical')">
          {{ t('timelineEditor.tooltips.splitVertical') }}
        </Button>
      </div>
    </template>
    <template v-else>
      <div class="flex flex-wrap items-center gap-2">
        <select
          class="h-8 rounded-md border bg-background px-2 text-xs"
          :aria-label="t('timelineEditor.tooltips.split')"
          :value="value.layout.direction"
          @change="value.layout.type === 'split' && emit('change', { ...value, layout: { ...value.layout, direction: ($event.target as HTMLSelectElement).value as 'horizontal' | 'vertical' } })"
        >
          <option value="horizontal">
            {{ t('timelineEditor.tooltips.splitHorizontal') }}
          </option>
          <option value="vertical">
            {{ t('timelineEditor.tooltips.splitVertical') }}
          </option>
        </select>
        <Input
          v-if="value.layout.direction === 'horizontal'" type="range" min="10" max="90" class="h-8 max-w-28"
          :aria-label="t('timelineEditor.tooltips.splitRatio')" :model-value="Math.round((value.layout.ratio ?? 0.5) * 100)"
          @change="value.layout.type === 'split' && emit('change', { ...value, layout: { ...value.layout, ratio: ($event.target as HTMLInputElement).valueAsNumber / 100 } })"
        />
      </div>
      <div v-for="child in (['first', 'second'] as const)" :key="child" class="ml-2 grid min-w-0 gap-1 border-l pl-2">
        <div class="flex items-center justify-between gap-2 text-xs">
          {{ child === 'first' ? t('timelineEditor.tooltips.firstBlock') : t('timelineEditor.tooltips.secondBlock') }}
          <Button size="sm" variant="ghost" @click="value.layout.type === 'split' && emit('change', value.layout[child === 'first' ? 'second' : 'first'])">
            {{ t('timelineEditor.tooltips.removeBlock') }}
          </Button>
        </div>
        <TimelineTooltipBlockEditor
          :value="value.layout[child]" :bindings="bindings" :depth="(depth ?? 0) + 1"
          @change="value.layout.type === 'split' && emit('change', { ...value, layout: { ...value.layout, [child]: $event } })"
        />
      </div>
    </template>
  </section>
</template>
