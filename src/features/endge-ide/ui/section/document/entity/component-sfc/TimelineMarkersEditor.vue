<script setup lang="ts">
import type { TimelineConfiguredMarker } from '@endge/core'
import type { TimelineRecipeChartPreview } from '@endge/ui-vue'
import { isTimelineMarkerExpression, TIMELINE_MARKER_CONDITIONS } from '@endge/core'
import { Infinity as InfinityIcon, LocateFixed, MapPin } from 'lucide-vue-next'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { Button } from '@/components/ui/button'
import TimelineBindingInput from './TimelineBindingInput.vue'
import TimelineMarkerAppearanceEditor from './TimelineMarkerAppearanceEditor.vue'
import TimelineMarkerAreaField from './TimelineMarkerAreaField.vue'
import TimelineSegmented from './TimelineSegmented.vue'
import TimelineSelectField from './TimelineSelectField.vue'
import TimelineSettingsRow from './TimelineSettingsRow.vue'

const props = defineProps<{
  marker: TimelineConfiguredMarker
  markerTitle?: string
  placing?: boolean
  preview?: TimelineRecipeChartPreview
}>()
const emit = defineEmits<{
  marker: [patch: Partial<TimelineConfiguredMarker>]
  place: []
}>()
const { t } = useI18n()
const placementLabel = computed(() => props.placing ? t('timelineEditor.markers.cancelPlacement') : t('timelineEditor.markers.chooseOnChart'))
const bindings = computed(() => props.preview?.expressionBindings ?? {})
const markerBindings = computed(() => {
  const task = props.preview?.data.tasks?.find(task => task != null)
  return { ...bindings.value, $timeline: { ...bindings.value.$timeline as object | undefined, selection: { task, taskIds: [] }, drag: { task } } }
})
const markerTimes = computed(() => props.preview?.liveMarkerTimes?.value ?? props.preview?.markerTimes)
const formatter = computed(() => new Intl.DateTimeFormat(props.preview?.markerLocale, {
  dateStyle: 'short',
  timeStyle: 'short',
  timeZone: props.preview?.markerTimezone ?? 'UTC',
}))
const fields = ['time', 'endTime'] as const
const visibleFields = computed(() => fields.filter(field => field !== 'endTime' || props.marker?.kind === 'range'))
const kindOptions = computed(() => [
  { value: 'line' as const, label: t('timelineEditor.markers.lineShort') },
  { value: 'range' as const, label: t('timelineEditor.markers.range') },
])
const conditionOptions = computed(() => [
  { value: 'always', label: t('timelineEditor.markers.always') },
  { value: 'selection', label: t('timelineEditor.markers.onSelection') },
  { value: 'drag', label: t('timelineEditor.markers.onDrag') },
  { value: 'expression', label: t('timelineEditor.markers.expression') },
])
const taskAnchorsAvailable = computed(() => {
  const mode = conditionMode(props.marker.when)
  return mode === 'selection' || mode === 'drag'
})
const fieldLabels = computed(() => ({
  time: t('timelineEditor.markers.time'),
  endTime: t('timelineEditor.markers.endTime'),
}))

function conditionMode(when: TimelineConfiguredMarker['when']) {
  if (when === undefined || when === true) {
    return 'always'
  }
  if (isTimelineMarkerExpression(when)) {
    if (when.expression === TIMELINE_MARKER_CONDITIONS.selection) {
      return 'selection'
    }
    if (when.expression === TIMELINE_MARKER_CONDITIONS.drag) {
      return 'drag'
    }
  }
  return 'expression'
}

function changeConditionMode(marker: TimelineConfiguredMarker, mode: unknown) {
  if (mode === 'always') {
    emit('marker', { when: undefined })
  }
  else if (mode === 'selection' || mode === 'drag') {
    emit('marker', { when: { expression: TIMELINE_MARKER_CONDITIONS[mode] } })
  }
  else if (mode === 'expression' && conditionMode(marker.when) !== mode) {
    emit('marker', { when: { expression: 'true' } })
  }
}

function conditionText(when: TimelineConfiguredMarker['when']) {
  return isTimelineMarkerExpression(when) ? when.expression : String(when ?? '')
}

function anchor(marker: TimelineConfiguredMarker, field: 'time' | 'endTime', edge: 'start' | 'end') {
  const mode = conditionMode(marker.when)
  const path = mode === 'drag' ? '$timeline.drag' : '$timeline.selection.task'
  changeField(field, `${path}.${edge}Time`, true)
}

function displayField(marker: TimelineConfiguredMarker, field: typeof fields[number]) {
  const value = marker[field]
  if (isTimelineMarkerExpression(value)) {
    return value.expression
  }
  const time = value === undefined ? Number.NaN : new Date(value).getTime()
  return Number.isFinite(time) ? new Date(time).toISOString().slice(0, 19) : ''
}

function changeField(field: typeof fields[number], value: string, expression: boolean) {
  emit('marker', { [field]: expression ? { expression: value } : !value ? value : `${value}Z` })
}

function toggleOpen(field: typeof fields[number]) {
  if (field === 'time') {
    emit('marker', { openStart: props.marker.openStart ? undefined : true, openEnd: undefined })
  }
  else {
    emit('marker', { openEnd: props.marker.openEnd ? undefined : true, openStart: undefined })
  }
}
function isOpen(field: typeof fields[number]) {
  return field === 'time' ? props.marker.openStart : props.marker.openEnd
}
</script>

<template>
  <div class="w-full min-w-0" data-testid="timeline-markers-settings">
    <article class="min-w-0 rounded-lg border bg-card/50">
      <header class="flex min-w-0 items-center gap-2 border-b px-3 py-1.5">
        <span class="size-2.5 shrink-0 rounded-full ring-1 ring-foreground/10" :style="{ background: marker.color ?? '#ef4444' }" aria-hidden="true" />
        <input
          class="h-7 min-w-0 flex-1 rounded-sm bg-transparent px-1 text-[13px] font-medium outline-none focus-visible:ring-1 focus-visible:ring-ring"
          :value="marker.name ?? markerTitle" :aria-label="$t('timelineEditor.markers.variantName')"
          @change="emit('marker', { name: ($event.target as HTMLInputElement).value.trim() || undefined })"
        >
        <div class="ml-auto flex shrink-0 items-center gap-1">
          <Button
            v-if="markerTimes?.has(marker.id)"
            type="button" size="icon" variant="ghost" class="size-7 text-muted-foreground"
            :aria-label="$t('timelineEditor.markers.focus')" :data-tooltip="$t('timelineEditor.markers.focus')"
            @click="preview?.focusMarker?.(markerTimes!.get(marker.id)!)"
          >
            <LocateFixed class="size-3.5" aria-hidden="true" />
          </Button>
          <Button
            type="button" size="icon" variant="ghost" class="size-7 text-muted-foreground aria-pressed:bg-primary/10 aria-pressed:text-primary"
            :aria-label="placementLabel" :data-tooltip="placementLabel" :aria-pressed="Boolean(placing)" @click="emit('place')"
          >
            <MapPin class="size-3.5" aria-hidden="true" />
          </Button>
        </div>
      </header>
      <div class="grid min-w-0 px-3 py-1.5">
        <TimelineSettingsRow :label="$t('timelineEditor.markers.type')">
          <TimelineSegmented
            :model-value="marker.kind" :options="kindOptions" :label="$t('timelineEditor.markers.type')"
            @update:model-value="emit('marker', { kind: $event })"
          />
        </TimelineSettingsRow>
        <TimelineMarkerAreaField :value="marker.area" @change="emit('marker', { area: $event })" />
        <TimelineSettingsRow :label="$t('timelineEditor.markers.when')" :hint="conditionMode(marker.when) === 'drag' ? $t('timelineEditor.markers.dragHint') : undefined">
          <TimelineSelectField
            :model-value="conditionMode(marker.when)" :options="conditionOptions" :label="$t('timelineEditor.markers.when')"
            @update:model-value="changeConditionMode(marker, $event)"
          />
        </TimelineSettingsRow>
        <TimelineSettingsRow v-if="conditionMode(marker.when) === 'expression'" :label="$t('timelineEditor.markers.conditionExpression')" stacked>
          <TimelineBindingInput
            class="w-full"
            scope="timeline-marker" :bindings="markerBindings" always-bound
            :label="$t('timelineEditor.markers.conditionExpression')"
            :value="conditionText(marker.when)" :expression-example="TIMELINE_MARKER_CONDITIONS.drag"
            @change="value => emit('marker', { when: value.trim() ? { expression: value.trim() } : undefined })"
          />
        </TimelineSettingsRow>
        <TimelineSettingsRow
          v-for="field in visibleFields" :key="field"
          :label="fieldLabels[field]" align-label-top
        >
          <div class="grid w-full min-w-0 gap-1">
            <div class="flex min-w-0 items-start gap-1">
              <TimelineBindingInput
                v-if="!isOpen(field)" class="min-w-0 flex-1"
                :label="fieldLabels[field]"
                scope="timeline-marker" :bindings="markerBindings"
                date-time
                :value="displayField(marker, field)"
                :binding="isTimelineMarkerExpression(marker[field])"
                expression-example="$timeline.time.now"
                :description="field === 'time' && markerTimes?.has(marker.id) ? $t('timelineEditor.markers.resolved', { time: formatter.format(markerTimes.get(marker.id)!) }) : undefined"
                @change="(value, expression) => changeField(field, value, expression)"
              />
              <Button
                v-if="marker.kind === 'range'" type="button" :size="isOpen(field) ? 'sm' : 'icon'" variant="ghost" class="h-9 shrink-0 text-muted-foreground"
                :aria-pressed="Boolean(isOpen(field))" :aria-label="$t('timelineEditor.markers.openEdge')" :data-tooltip="$t('timelineEditor.markers.openEdge')"
                @click="toggleOpen(field)"
              >
                <InfinityIcon class="size-3.5" aria-hidden="true" />
                <span v-if="isOpen(field)">{{ $t('timelineEditor.markers.openEdge') }}</span>
              </Button>
            </div>
            <div v-if="!isOpen(field) && taskAnchorsAvailable" class="flex flex-wrap items-center gap-1">
              <Button type="button" size="sm" variant="ghost" class="h-6 px-2 text-[11px] text-muted-foreground hover:text-foreground" @click="anchor(marker, field, 'start')">
                {{ $t('timelineEditor.markers.taskStart') }}
              </Button>
              <Button type="button" size="sm" variant="ghost" class="h-6 px-2 text-[11px] text-muted-foreground hover:text-foreground" @click="anchor(marker, field, 'end')">
                {{ $t('timelineEditor.markers.taskEnd') }}
              </Button>
            </div>
          </div>
        </TimelineSettingsRow>
      </div>
    </article>
    <TimelineMarkerAppearanceEditor
      class="mt-3" :value="marker" :range="marker.kind === 'range'" :open-start="marker.openStart" :open-end="marker.openEnd"
      :bindings="markerBindings" :context="preview?.expressionContext" @change="emit('marker', $event)"
    />
  </div>
</template>
