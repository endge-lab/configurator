<script setup lang="ts">
import type { TimelineRecipeChartPreview, TimelineTimeScaleBandRange, TimelineTimeScalePresentation, TimelineTimeScalePreset } from '@endge/ui-vue'
import { Plus, Trash2 } from 'lucide-vue-next'
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import TimelineSettingsRow from './TimelineSettingsRow.vue'
import TimelineTimeScaleColor from './TimelineTimeScaleColor.vue'

const props = defineProps<{
  preset: TimelineTimeScalePreset
  local?: TimelineTimeScalePresentation
  inherited?: TimelineTimeScalePresentation
  preview?: TimelineRecipeChartPreview
  level?: boolean
}>()
const emit = defineEmits<{ change: [presentation: TimelineTimeScalePresentation | undefined] }>()
const { t } = useI18n()
const invalidRange = ref(false)
const hour = 3_600_000

const settings = computed(() => ({ ...props.inherited, ...props.local }))
const theme = computed(() => props.preview?.gridThemeTokens)
const calendarHeader = computed(() => settings.value.majorBackground
  ?? String(theme.value?.['--nova-timeline-timescale-calendar-header-bg'] ?? 'rgba(100, 116, 139, 0.14)'))
const weekend = computed(() => settings.value.weekendBackground
  ?? String(theme.value?.['--nova-timeline-timescale-weekend-bg']
    ?? theme.value?.['--nova-timeline-grid-vertical-stripe-bg']
    ?? 'rgba(0, 92, 241, 0.04)'))
const defaultColors = computed(() => [
  String(theme.value?.['--nova-timeline-timescale-band-1-bg'] ?? 'rgba(59, 130, 246, 0.17)'),
  String(theme.value?.['--nova-timeline-timescale-band-2-bg'] ?? 'rgba(20, 184, 166, 0.16)'),
  String(theme.value?.['--nova-timeline-timescale-band-3-bg'] ?? 'rgba(100, 116, 139, 0.16)'),
])
const colors = computed(() => settings.value.bandColors ?? defaultColors.value)
const ranges = computed(() => settings.value.bandRanges ?? [])

function update<K extends keyof TimelineTimeScalePresentation>(key: K, value: TimelineTimeScalePresentation[K]): void {
  const next = { ...props.local }
  if (value === undefined) {
    delete next[key]
  }
  else {
    next[key] = value
  }
  emit('change', Object.keys(next).length ? next : undefined)
}

function setColor(index: number, color?: string): void {
  const next = [...colors.value]
  next.splice(index, 1, ...(color === undefined ? [] : [color]))
  update('bandColors', next)
}

function setRange(index: number, patch?: Partial<TimelineTimeScaleBandRange>): void {
  const next = patch
    ? ranges.value.map((range, position) => position === index ? { ...range, ...patch } : range)
    : ranges.value.filter((_, position) => position !== index)
  next.sort((a, b) => a.start - b.start)
  invalidRange.value = next.some((range, position) => !Number.isFinite(range.start) || !Number.isFinite(range.end)
    || range.start >= range.end || (next[position - 1]?.end ?? -Infinity) > range.start)
  if (!invalidRange.value) {
    update('bandRanges', next)
  }
}

function addRange(): void {
  const visibleStart = props.preview?.timeScaleRange?.value?.start ?? Date.now()
  const start = ranges.value.at(-1)?.end ?? Math.floor(visibleStart / hour) * hour
  invalidRange.value = false
  update('bandRanges', [...ranges.value, { start, end: start + 8 * hour, color: colors.value[0] ?? defaultColors.value[0]! }])
}

function dateValue(value: number): string {
  return new Date(value).toISOString().slice(0, -1)
}

function updateRangeDates(index: number, event: Event): void {
  const row = (event.target as HTMLElement).closest('fieldset')
  const start = row?.querySelector<HTMLInputElement>('[data-boundary="start"]')?.value
  const end = row?.querySelector<HTMLInputElement>('[data-boundary="end"]')?.value
  setRange(index, { start: Date.parse(`${start}Z`), end: Date.parse(`${end}Z`) })
}
</script>

<template>
  <div v-if="preset === 'calendar' || preset === 'bands'" class="grid min-w-0 gap-1">
    <template v-if="preset === 'calendar'">
      <TimelineSettingsRow
        :preset-path="level ? undefined : 'options.timeScale.presentation.majorBackground'" :label="t('timelineEditor.timeScale.calendarHeaderColor')"
      >
        <TimelineTimeScaleColor :label="t('timelineEditor.timeScale.calendarHeaderColor')" :value="calendarHeader" @change="update('majorBackground', $event)" />
      </TimelineSettingsRow>
      <TimelineSettingsRow
        :preset-path="level ? undefined : 'options.timeScale.presentation.weekendBackground'" :label="t('timelineEditor.timeScale.weekendColor')"
      >
        <TimelineTimeScaleColor :label="t('timelineEditor.timeScale.weekendColor')" :value="weekend" @change="update('weekendBackground', $event)" />
      </TimelineSettingsRow>
    </template>
    <template v-if="preset === 'bands'">
      <TimelineSettingsRow
        :preset-path="level ? undefined : 'options.timeScale.presentation.bandColors'" :label="t('timelineEditor.timeScale.bandColors')" :hint="t('timelineEditor.timeScale.bandColorsHint')" stacked
      >
        <div class="flex flex-wrap items-center gap-1.5">
          <div v-for="(color, index) in colors" :key="index" class="flex items-center gap-0.5">
            <TimelineTimeScaleColor :label="t('timelineEditor.timeScale.bandColor', { number: index + 1 })" :value="color" @change="setColor(index, $event)" />
            <Button
              type="button" size="icon" variant="ghost" class="size-7 text-muted-foreground"
              :aria-label="t('timelineEditor.timeScale.removeBandColor', { number: index + 1 })" @click="setColor(index)"
            >
              <Trash2 class="size-3.5" aria-hidden="true" />
            </Button>
          </div>
          <Button
            type="button" size="icon" variant="ghost" class="size-8" :aria-label="t('timelineEditor.timeScale.addBandColor')"
            :data-tooltip="t('timelineEditor.timeScale.addBandColor')" @click="setColor(colors.length, defaultColors[colors.length % defaultColors.length])"
          >
            <Plus class="size-4" aria-hidden="true" />
          </Button>
        </div>
      </TimelineSettingsRow>
      <TimelineSettingsRow
        :preset-path="level ? undefined : 'options.timeScale.presentation.bandRanges'" :label="t('timelineEditor.timeScale.bandRanges')" :hint="t('timelineEditor.timeScale.bandRangesHint')" stacked
      >
        <div class="grid w-full min-w-0 gap-2">
          <fieldset v-for="(range, index) in ranges" :key="index" class="grid min-w-0 gap-1 rounded-md border border-border/65 p-2">
            <legend class="sr-only">
              {{ t('timelineEditor.timeScale.bandRange', { number: index + 1 }) }}
            </legend>
            <div class="grid min-w-0 gap-2 @md/settings:grid-cols-2">
              <label class="grid min-w-0 gap-1 text-xs text-muted-foreground">
                {{ t('timelineEditor.timeScale.bandStart') }}
                <Input
                  type="datetime-local" :step="range.start % 60_000 === 0 ? 60 : 0.001" data-boundary="start"
                  :model-value="dateValue(range.start)" class="h-8 bg-background px-2 text-xs"
                  @change="updateRangeDates(index, $event)"
                />
              </label>
              <label class="grid min-w-0 gap-1 text-xs text-muted-foreground">
                {{ t('timelineEditor.timeScale.bandEnd') }}
                <Input
                  type="datetime-local" :step="range.end % 60_000 === 0 ? 60 : 0.001" data-boundary="end"
                  :model-value="dateValue(range.end)" class="h-8 bg-background px-2 text-xs"
                  @change="updateRangeDates(index, $event)"
                />
              </label>
            </div>
            <div class="flex min-w-0 items-center gap-1.5">
              <Input
                :model-value="range.label" class="h-8 min-w-0 bg-background px-2 text-xs"
                :aria-label="t('timelineEditor.timeScale.bandLabel')" :placeholder="t('timelineEditor.timeScale.bandLabel')"
                @change="setRange(index, { label: ($event.target as HTMLInputElement).value || undefined })"
              />
              <TimelineTimeScaleColor :label="t('timelineEditor.timeScale.bandColor', { number: index + 1 })" :value="range.color" @change="setRange(index, { color: $event })" />
              <Button type="button" size="icon" variant="ghost" class="size-8 shrink-0" :aria-label="t('common.delete')" @click="setRange(index)">
                <Trash2 class="size-4" aria-hidden="true" />
              </Button>
            </div>
          </fieldset>
          <p v-if="invalidRange" role="alert" class="text-xs text-destructive">
            {{ t('timelineEditor.timeScale.bandRangeError') }}
          </p>
          <Button type="button" size="sm" variant="outline" class="h-8 justify-self-start" @click="addRange">
            <Plus class="size-4" aria-hidden="true" />
            {{ t('timelineEditor.timeScale.addBandRange') }}
          </Button>
        </div>
      </TimelineSettingsRow>
    </template>
  </div>
</template>
