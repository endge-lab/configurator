<script setup lang="ts">
import type { TimelineRecipeEdge, TimelineRecipeElementX } from '@endge/core'
import { timelineRecipeTaskPath } from '@endge/core'
import { Clock3 } from 'lucide-vue-next'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import TimelineBindingInput from './TimelineBindingInput.vue'
import TimelineRecipeBoundaryEditor from './TimelineRecipeBoundaryEditor.vue'

const props = defineProps<{
  axis: 'X' | 'Y'
  coordinate: TimelineRecipeElementX
  bindings: Readonly<Record<string, unknown>>
  instants: string[]
  timeEdges?: Readonly<Record<TimelineRecipeEdge, boolean>>
  relative?: boolean
  taskTime?: boolean
  pixelOnly?: boolean
}>()
const emit = defineEmits<{ coordinate: [value: TimelineRecipeElementX] }>()
const { t } = useI18n()
const edge = computed<TimelineRecipeEdge | undefined>(() => {
  const coordinate = props.coordinate
  if (coordinate.mode !== 'time') {
    return coordinate.edge ?? 'start'
  }
  if (props.taskTime && !coordinate.anchorExpression) {
    if (coordinate.field === 'startTime') {
      return 'start'
    }
    if (coordinate.field === 'endTime') {
      return 'end'
    }
  }
  return undefined
})
const canChooseTime = computed(() => Boolean(props.taskTime || props.timeEdges?.[edge.value ?? 'start']))
const edges = computed(() => [
  { value: 'start', label: props.axis === 'X' ? t('timelineEditor.recipes.coordinateLeft') : t('timelineEditor.recipes.coordinateTop') },
  { value: 'end', label: props.axis === 'X' ? t('timelineEditor.recipes.coordinateRight') : t('timelineEditor.recipes.coordinateBottom') },
] as const)
const modes = computed(() => [
  { value: 'px', label: t('timelineEditor.recipes.coordinatePixels'), symbol: 'px' },
  ...(!props.pixelOnly
    ? [{ value: 'ratio', label: t('timelineEditor.recipes.coordinatePercent'), symbol: '%' }] as const
    : []),
  ...((props.taskTime || props.timeEdges?.start || props.timeEdges?.end || props.coordinate.mode === 'time' || props.coordinate.mode === 'time-offset')
    ? [{ value: 'time', label: t('timelineEditor.recipes.coordinateTime'), symbol: '' }] as const
    : []),
] as const)
const unit = computed(() => {
  if (props.coordinate.mode === 'ratio') {
    return '%'
  }
  return props.coordinate.mode === 'px' ? 'px' : t('timelineEditor.recipes.coordinateMilliseconds')
})
const label = computed(() => `${props.axis}, ${unit.value}`)
const timeReference = computed(() => {
  if (!edge.value || !props.timeEdges?.[edge.value]) {
    return t('timelineEditor.recipes.coordinateTimeEdgeUnavailable')
  }
  if (props.relative) {
    return edge.value === 'start' ? t('timelineEditor.recipes.coordinateBlockStart') : t('timelineEditor.recipes.coordinateBlockEnd')
  }
  return edge.value === 'start' ? t('timelineEditor.recipes.timeFromStart') : t('timelineEditor.recipes.timeFromEnd')
})
const literal = computed(() => props.coordinate.mode === 'ratio' ? props.coordinate.offset * 100 : props.coordinate.offset)

const expression = computed(() => {
  const coordinate = props.coordinate
  if (coordinate.offsetExpression === undefined && coordinate.mode === 'time' && coordinate.offsetField) {
    return `${coordinate.offset} ${coordinate.subtract ? '-' : '+'} ${timelineRecipeTaskPath(coordinate.offsetField)}`
  }
  return coordinate.offsetExpression
})

function selectMode(mode: 'px' | 'ratio' | 'time') {
  const origin = edge.value ?? 'start'
  if (mode === 'time') {
    if (!canChooseTime.value || props.coordinate.mode === 'time-offset') {
      return
    }
    if (!props.taskTime) {
      emit('coordinate', { mode: 'time-offset', edge: origin, offset: 0 })
    }
    else if (props.coordinate.mode !== 'time') {
      emit('coordinate', { mode, field: origin === 'end' ? 'endTime' : 'startTime', offset: 0 })
    }
  }
  else if (props.coordinate.mode !== mode) {
    emit('coordinate', { mode, edge: origin, offset: mode === 'ratio' ? 0.5 : 0 })
  }
}

function selectEdge(value: TimelineRecipeEdge) {
  const coordinate = props.coordinate
  if (edge.value === value || (coordinate.mode === 'time-offset' && !props.timeEdges?.[value])) {
    return
  }
  if (coordinate.mode === 'time') {
    emit('coordinate', { ...coordinate, field: value === 'end' ? 'endTime' : 'startTime', anchorExpression: undefined })
  }
  else {
    emit('coordinate', { ...coordinate, edge: value })
  }
}

function setOffset(offset: number, offsetExpression?: string) {
  const coordinate = props.coordinate
  emit('coordinate', coordinate.mode === 'time'
    ? { ...coordinate, offset, offsetExpression, offsetField: undefined, subtract: undefined }
    : { ...coordinate, offset, offsetExpression })
}

function changeOffset(value: string, binding: boolean) {
  if (!value.trim()) {
    return
  }
  if (binding) {
    setOffset(props.coordinate.offset, value.trim())
    return
  }
  const number = Number(value)
  if (Number.isFinite(number)) {
    const offset = props.coordinate.mode === 'ratio' ? Math.max(0, Math.min(100, number)) / 100 : number
    setOffset(offset)
  }
}
</script>

<template>
  <div class="grid min-w-0 gap-1.5">
    <div class="flex flex-wrap items-center gap-2">
      <span class="w-4 shrink-0 text-xs font-semibold">{{ axis }}</span>
      <div role="group" :aria-label="$t('timelineEditor.recipes.coordinateUnit', { axis })" class="inline-flex rounded-md bg-muted p-0.5">
        <button
          v-for="mode in modes" :key="mode.value" type="button"
          :aria-label="mode.label"
          :data-tooltip="mode.value === 'time' && !canChooseTime ? $t('timelineEditor.recipes.coordinateTimeEdgeUnavailable') : mode.label"
          :aria-pressed="coordinate.mode === mode.value || (mode.value === 'time' && coordinate.mode === 'time-offset')"
          :aria-disabled="mode.value === 'time' && !canChooseTime ? true : undefined"
          class="grid h-7 min-w-8 place-items-center rounded-sm px-1.5 text-xs text-muted-foreground outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring aria-disabled:opacity-40 aria-pressed:bg-background aria-pressed:text-primary"
          @click="selectMode(mode.value)"
        >
          <Clock3 v-if="mode.value === 'time'" class="size-3.5" aria-hidden="true" />
          <span v-else>{{ mode.symbol }}</span>
        </button>
      </div>
      <div
        v-if="coordinate.mode !== 'time' || taskTime" role="group" :aria-label="$t('timelineEditor.recipes.coordinateEdge', { axis })"
        class="ml-auto inline-flex rounded-md bg-muted p-0.5"
      >
        <button
          v-for="option in edges" :key="option.value" type="button"
          :aria-pressed="edge === option.value" :aria-label="option.label" :data-tooltip="option.label"
          :aria-disabled="coordinate.mode === 'time-offset' && !timeEdges?.[option.value] ? true : undefined"
          class="grid h-7 w-8 place-items-center rounded-sm text-muted-foreground outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring aria-disabled:opacity-40 aria-pressed:bg-background aria-pressed:text-primary"
          @click="selectEdge(option.value)"
        >
          <span
            class="flex items-center before:size-1.5 before:rounded-full before:bg-current after:bg-current"
            :class="[
              axis === 'X' ? 'after:h-px after:w-2.5' : 'flex-col after:h-2.5 after:w-px',
              option.value === 'end' && (axis === 'X' ? 'flex-row-reverse' : 'flex-col-reverse'),
            ]"
            aria-hidden="true"
          />
        </button>
      </div>
    </div>
    <TimelineBindingInput
      v-if="coordinate.mode !== 'time' || taskTime" :value="expression ?? String(literal)"
      :bindings="bindings" :label="label" :unit="unit" scope="timeline-recipe" numeric
      @change="changeOffset"
    />
    <TimelineRecipeBoundaryEditor
      v-if="coordinate.mode === 'time'" :boundary="coordinate" :instants="instants" :bindings="bindings" time relative
      :time-source-only="taskTime" @update:boundary="$event && emit('coordinate', $event)"
    />
    <p v-if="coordinate.mode === 'time-offset'" class="text-xs text-muted-foreground">
      {{ timeReference }}
    </p>
  </div>
</template>
