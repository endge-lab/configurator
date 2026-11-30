<script setup lang="ts">
import type { TimelineRecipeBoundary } from '@endge/core'
import { timelineRecipeTaskPath } from '@endge/core'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import TimelineBindingInput from './TimelineBindingInput.vue'
import TimelineSelectField from './TimelineSelectField.vue'

const props = defineProps<{
  boundary?: TimelineRecipeBoundary
  instants: string[]
  bindings: Readonly<Record<string, unknown>>
  time?: boolean
  timeSourceOnly?: boolean
  vertical?: boolean
  relative?: boolean
  optional?: boolean
  defaultEdge?: 'start' | 'end'
}>()
const emit = defineEmits<{ 'update:boundary': [value: TimelineRecipeBoundary | undefined] }>()
const { t } = useI18n()
const otherInstants = computed(() => props.instants.filter(field => field !== 'startTime' && field !== 'endTime'))
const anchor = computed(() => {
  const at = props.boundary
  if (!at || at.mode !== 'time') {
    return at?.mode === 'px' ? at.edge : at?.mode ?? ''
  }
  if (at.anchorExpression) {
    return 'time-expression'
  }
  if (at.field === 'startTime') {
    return 'time-start'
  }
  if (at.field === 'endTime') {
    return 'time-end'
  }
  return 'time-field'
})
const timeSources = computed(() => [
  { value: 'time-start', label: t('timelineEditor.recipes.timeFromStart') },
  { value: 'time-end', label: t('timelineEditor.recipes.timeFromEnd') },
  ...(otherInstants.value.length || anchor.value === 'time-field'
    ? [{ value: 'time-field', label: t('timelineEditor.recipes.timeField') }]
    : []),
  { value: 'time-expression', label: t('timelineEditor.recipes.timeExpression') },
])
const timeFields = computed(() => {
  const at = props.boundary
  const fields = at?.mode === 'time' && !otherInstants.value.includes(at.field)
    ? [at.field, ...otherInstants.value]
    : otherInstants.value
  return fields.map(field => ({ value: field, label: field }))
})
const expression = computed(() => {
  const at = props.boundary
  if (at?.offsetExpression) {
    return at.offsetExpression
  }
  if (at?.mode === 'time' && at.offsetField) {
    return `${at.offset} ${at.subtract ? '-' : '+'} ${timelineRecipeTaskPath(at.offsetField)}`
  }
  return undefined
})
const value = computed(() => {
  const at = props.boundary
  if (!at) {
    return ''
  }
  return expression.value ?? String(at.mode === 'ratio' ? at.offset * 100 : at.offset)
})
const offsetLabel = computed(() => {
  if (props.boundary?.mode === 'ratio') {
    return props.vertical ? t('timelineEditor.recipes.offsetHeightPercent') : t('timelineEditor.recipes.offsetPercent')
  }
  if (props.boundary?.mode === 'time') {
    return t('timelineEditor.recipes.offsetMs')
  }
  return t('timelineEditor.recipes.offsetPx')
})

function read(event: Event): string {
  return (event.target as HTMLSelectElement).value
}

function setAnchor(mode: string) {
  const previous = props.boundary
  if (!mode) {
    emit('update:boundary', undefined)
  }
  else if (mode === 'ratio') {
    emit('update:boundary', { mode: 'ratio', offset: 0.5 })
  }
  else if (mode.startsWith('time-')) {
    const field = mode === 'time-end'
      ? 'endTime'
      : mode === 'time-field' ? otherInstants.value[0] ?? 'startTime' : 'startTime'
    const timeOffset = previous?.mode === 'time'
      ? { offset: previous.offset, offsetExpression: previous.offsetExpression, offsetField: previous.offsetField, subtract: previous.subtract }
      : { offset: 0 }
    emit('update:boundary', {
      mode: 'time',
      field,
      ...timeOffset,
      anchorExpression: mode === 'time-expression' ? timelineRecipeTaskPath(previous?.mode === 'time' ? previous.field : field) : undefined,
    })
  }
  else {
    const pixelOffset = previous?.mode === 'px' ? previous : { offset: 0 }
    emit('update:boundary', { ...pixelOffset, mode: 'px', edge: mode === 'end' ? 'end' : 'start' })
  }
}

function setOffset(offset: number, source?: string) {
  const at = props.boundary
  if (!at) {
    return
  }
  if (at.mode === 'time') {
    emit('update:boundary', { ...at, offset, offsetExpression: source, offsetField: undefined, subtract: undefined })
  }
  else {
    emit('update:boundary', { ...at, offset, offsetExpression: source })
  }
}

function changeOffset(next: string, binding: boolean) {
  const at = props.boundary
  if (!at || !next.trim()) {
    return
  }
  if (binding) {
    setOffset(at.offset, next.trim())
    return
  }
  const number = Number(next)
  if (!Number.isFinite(number)) {
    return
  }
  const offset = at.mode === 'ratio'
    ? Math.max(0, Math.min(100, number)) / 100
    : number
  setOffset(offset)
}

function setTimeField(field: string) {
  const at = props.boundary
  if (at?.mode === 'time') {
    emit('update:boundary', { ...at, field })
  }
}

function changeAnchorExpression(source: string) {
  const at = props.boundary
  if (at?.mode === 'time' && source.trim()) {
    emit('update:boundary', { ...at, anchorExpression: source.trim() })
  }
}
</script>

<template>
  <div class="grid min-w-0 gap-2" :class="{ 'sm:grid-cols-2': !timeSourceOnly }">
    <TimelineSelectField
      v-if="timeSourceOnly" open-above class="w-full @md/settings:w-full"
      :label="$t('timelineEditor.recipes.anchor')" :model-value="anchor" :options="timeSources"
      @update:model-value="setAnchor"
    />
    <label v-else class="grid min-w-0 gap-1 text-xs">
      {{ $t('timelineEditor.recipes.anchor') }}
      <select class="recipe-select" :value="anchor" @change="setAnchor(read($event))">
        <option v-if="optional" value="">{{ defaultEdge === 'end' ? $t('timelineEditor.recipes.edgeEnd') : $t('timelineEditor.recipes.edgeStart') }}</option>
        <option value="start">{{ vertical ? $t('timelineEditor.recipes.pxFromTop') : $t('timelineEditor.recipes.pxFromStart') }}</option>
        <option value="end">{{ vertical ? $t('timelineEditor.recipes.pxFromBottom') : $t('timelineEditor.recipes.pxFromEnd') }}</option>
        <option v-if="time || relative" value="ratio">{{ vertical ? $t('timelineEditor.recipes.relativeHeight') : $t('timelineEditor.recipes.relativeWidth') }}</option>
        <template v-if="time">
          <option v-for="source in timeSources" :key="source.value" :value="source.value">{{ source.label }}</option>
        </template>
      </select>
    </label>
    <div v-if="boundary && !timeSourceOnly" class="grid min-w-0 gap-1 text-xs">
      <span>{{ offsetLabel }}</span>
      <TimelineBindingInput
        :value="value" :label="offsetLabel" :bindings="bindings"
        scope="timeline-recipe" numeric :expression-example="boundary.mode === 'time' ? '$task.takeoffDurationMinutes * 60000' : undefined"
        @change="changeOffset"
      />
    </div>
    <template v-if="boundary?.mode === 'time' && anchor === 'time-field'">
      <TimelineSelectField
        v-if="timeSourceOnly" open-above class="w-full @md/settings:w-full"
        :label="$t('timelineEditor.recipes.timeField')" :model-value="boundary.field" :options="timeFields"
        @update:model-value="setTimeField"
      />
      <label v-else class="grid min-w-0 gap-1 text-xs">
        {{ $t('timelineEditor.recipes.timeField') }}
        <select class="recipe-select" :value="boundary.field" @change="setTimeField(read($event))">
          <option v-for="field in timeFields" :key="field.value" :value="field.value">{{ field.label }}</option>
        </select>
      </label>
    </template>
    <div v-if="boundary?.mode === 'time' && boundary.anchorExpression" class="col-span-full grid min-w-0 gap-1 text-xs">
      <span>{{ $t('timelineEditor.recipes.timeExpression') }}</span>
      <TimelineBindingInput
        :value="boundary.anchorExpression" always-bound :label="$t('timelineEditor.recipes.timeExpression')" :bindings="bindings"
        scope="timeline-recipe" expression-example="$task.startTime" @change="changeAnchorExpression"
      />
    </div>
  </div>
</template>

<style scoped>
.recipe-select {
  min-width: 0;
  height: 2rem;
  padding-inline-start: .5rem;
  border: 1px solid var(--border);
  border-radius: .375rem;
  background-color: var(--background);
  color: inherit;
}
</style>
