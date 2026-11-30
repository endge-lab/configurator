<script setup lang="ts">
import type { TimelineTimeScalePresentation, TimelineTimeScalePreset, TimelineTimeScaleZoomLevel } from '@endge/ui-vue'
import { useElementSize } from '@vueuse/core'
import { EyeOff } from 'lucide-vue-next'
import { DateTime } from 'ts-luxon'
import { computed, ref } from 'vue'
import { readTimeScaleStep } from './timeline-time-scale-duration'

type Row = 'major' | 'minor'
type Step = TimelineTimeScaleZoomLevel[Row]['step']

const props = defineProps<{
  selected: Row
  labels: Record<Row, string>
  visibleRows: Record<Row, boolean>
  minorLabels: boolean
  steps: Record<Row, string>
  preset: TimelineTimeScalePreset
  presentation: TimelineTimeScalePresentation
  timezone: string
  time: number
  start?: number
  duration: number
  height?: number
  minTickWidth?: number
  format: (row: Row, time: number) => string
}>()
const emit = defineEmits<{ select: [row: Row] }>()
const plot = ref<HTMLElement>()
const { width } = useElementSize(plot)
const rows = ['major', 'minor'] as const
const defaults = { major: { unit: 'hour', count: 1 }, minor: { unit: 'minute', count: 10 } } satisfies Record<Row, Step>
const steps = computed(() => ({
  major: readTimeScaleStep(props.steps.major) ?? defaults.major,
  minor: readTimeScaleStep(props.steps.minor) ?? defaults.minor,
}))
const date = computed(() => {
  const zoned = DateTime.fromMillis(props.start ?? props.time, { zone: props.timezone })
  return zoned.isValid ? zoned : DateTime.fromMillis(props.start ?? props.time, { zone: 'UTC' })
})
const start = computed(() => props.start ?? date.value.startOf(steps.value.major.unit).toMillis())
const end = computed(() => Math.min(8_640_000_000_000_000, start.value + props.duration))
const cellPreset = computed(() => props.preset === 'calendar' || props.preset === 'bands')
const height = computed(() => Math.max(60, Math.min(160, props.height ?? 76)))
const palette = ['var(--nova-timeline-timescale-band-1-bg, #dbeafe)', 'var(--nova-timeline-timescale-band-2-bg, #ccfbf1)', 'var(--nova-timeline-timescale-band-3-bg, #e2e8f0)']

function position(time: number): number {
  return Math.max(0, Math.min(100, (time - start.value) / (end.value - start.value) * 100))
}

function makeDivisions(row: Row) {
  const step = steps.value[row]
  let cursor = DateTime.fromMillis(start.value, { zone: date.value.zoneName }).startOf(step.unit)
  const unit = step.unit
  const oneStep = cursor.plus({ [unit]: step.count }).toMillis() - cursor.toMillis()
  if (!Number.isFinite(oneStep) || oneStep <= 0 || end.value <= start.value) {
    return []
  }

  // Keep the visual sample bounded at dense zooms, using the same calendar unit.
  const minimumSpacing = Math.max(row === 'major' ? 32 : 4, props.minTickWidth ?? 0)
  const maxVisible = Math.max(1, Math.min(96, Math.floor((width.value || 480) / minimumSpacing)))
  const stride = Math.max(1, Math.ceil((end.value - start.value) / oneStep / maxVisible))
  const delta = { [unit]: step.count * stride }
  const labelsVisible = row === 'major' || cellPreset.value
    || props.minorLabels
  let lastLabel = -Infinity
  const result = []
  for (let index = 0; index <= 96 && cursor.toMillis() < end.value; index++) {
    const value = cursor.toMillis()
    const weekend = cursor.weekday >= 6
    const next = cursor.plus(delta)
    cursor = next
    if (value < start.value && !(cellPreset.value || row === 'major')) {
      continue
    }
    const x = position(value)
    const cellEnd = position(next.isValid ? next.toMillis() : end.value)
    const labelPosition = cellPreset.value ? (x + cellEnd) / 2 : x
    const fitsLabel = (labelPosition - lastLabel) * (width.value || 480) / 100 >= 62
    const label = labelsVisible && fitsLabel ? props.format(row, value) : ''
    if (label) {
      lastLabel = labelPosition
    }
    result.push({ value, x, width: cellEnd - x, label, weekend })
  }
  return result
}

const divisions = computed(() => {
  const ranges = props.preset === 'bands' ? props.presentation.bandRanges : undefined
  const colors = props.presentation.bandColors ?? palette
  const major = ranges?.length
    ? ranges.filter(range => range.end > start.value && range.start < end.value).map((range) => {
        const x = position(range.start)
        return { value: range.start, x, width: position(range.end) - x, label: range.label ?? props.format('major', range.start), color: range.color }
      })
    : makeDivisions('major').map((cell, index) => ({
        ...cell,
        color: props.preset === 'bands' && colors.length ? colors[index % colors.length] : undefined,
      }))
  return { major, minor: makeDivisions('minor') }
})
</script>

<template>
  <div ref="plot" class="overflow-hidden rounded-md border bg-background" :style="{ backgroundColor: presentation.background }">
    <button
      v-for="row in rows" :key="row"
      type="button"
      class="scale-row relative block w-full overflow-hidden text-left text-xs tabular-nums outline-none hover:ring-1 hover:ring-inset hover:ring-primary/60 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary"
      :class="{ 'is-selected': row === selected }"
      :style="{
        height: visibleRows[row] ? `${height * (visibleRows.major && visibleRows.minor ? (row === 'major' ? 0.57 : 0.43) : 1)}px` : '24px',
        backgroundColor: !visibleRows[row] ? undefined : preset === 'calendar' && row === 'major' ? presentation.majorBackground : row === 'minor' ? presentation.minorBackground : undefined,
      }"
      :aria-label="labels[row]" :aria-pressed="row === selected" @click="emit('select', row)"
    >
      <span v-if="!visibleRows[row]" class="flex h-full items-center gap-1.5 bg-muted/55 px-2 text-[10px] text-muted-foreground" aria-hidden="true">
        <EyeOff class="size-3 shrink-0" aria-hidden="true" />
        {{ labels[row] }}
      </span>
      <template v-else>
        <span
          v-for="division in divisions[row]" :key="division.value" aria-hidden="true"
          class="absolute inset-y-0"
          :class="cellPreset ? 'border-l border-border/65' : 'w-px'"
          :style="{
            left: `${division.x}%`,
            width: cellPreset ? `${division.width}%` : undefined,
            backgroundColor: 'color' in division ? division.color : preset === 'calendar' && division.weekend ? presentation.weekendBackground : undefined,
          }"
        >
          <span
            v-if="!cellPreset"
            class="scale-mark absolute bottom-0 left-0 w-px"
            :class="row === 'major' ? 'h-2.5' : 'h-1.5'"
            :style="{ '--mark': row === 'major' ? presentation.majorLine : presentation.minorLine }"
          />
          <span
            v-if="division.label" class="scale-label absolute w-max truncate whitespace-nowrap rounded px-1.5"
            :class="[
              row === 'major' ? 'top-1.5 font-semibold' : 'top-1 text-[10px]',
              cellPreset ? 'inset-x-1 w-auto text-center' : division.x < 7 ? 'left-0 max-w-24' : division.x > 93 ? 'right-0 max-w-24' : 'left-0 max-w-24 -translate-x-1/2',
            ]"
            :style="{ '--label': row === 'major' ? presentation.majorText : presentation.minorText }"
          >{{ division.label }}</span>
        </span>
      </template>
      <span class="scale-outline pointer-events-none absolute inset-0" aria-hidden="true" />
    </button>
    <div class="relative grid h-11 grid-rows-2 border-t bg-muted/25" aria-hidden="true">
      <span
        v-for="division in divisions.major" :key="division.value"
        class="absolute inset-y-0 border-l border-border/65" :style="{ left: `${division.x}%` }"
      />
      <div class="relative border-b border-border/65">
        <span class="absolute inset-y-1.5 left-[12%] w-[36%] rounded-sm bg-primary/20" />
      </div>
      <div class="relative">
        <span class="absolute inset-y-1.5 left-[49%] w-[31%] rounded-sm bg-primary/15" />
      </div>
    </div>
  </div>
</template>

<style scoped>
.scale-row:first-of-type {
  border-bottom: 1px solid var(--border);
}

.scale-outline {
  border: 1px solid transparent;
}

.is-selected .scale-outline {
  border-color: color-mix(in oklab, var(--primary) 56%, transparent);
  background: color-mix(in oklab, var(--primary) 5%, transparent);
}

.scale-mark {
  background: var(--mark, var(--muted-foreground));
}

.scale-label {
  color: var(--label, var(--muted-foreground));
}

.is-selected .scale-mark {
  background: var(--primary);
}

.is-selected .scale-label {
  color: var(--primary);
  background: color-mix(in oklab, var(--background) 88%, var(--primary));
}
</style>
