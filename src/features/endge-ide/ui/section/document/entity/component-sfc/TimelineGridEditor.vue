<script setup lang="ts">
import type { TimelineRecipeChartPreview } from '@endge/ui-vue'
import { resolveTimelineGrid } from '@endge/ui-vue'
import { computed, shallowReactive, useId } from 'vue'
import { useI18n } from 'vue-i18n'
import ColorOpacityPicker from '@/components/ui/color-opacity-picker/ColorOpacityPicker.vue'
import { Switch } from '@/components/ui/switch'
import { useTimelinePresetOwner } from './timeline-preset-settings'
import { timelineColorAppearance, writeTimelineColor } from './timeline-recipe-appearance'
import TimelineNumberField from './TimelineNumberField.vue'
import TimelineSegmented from './TimelineSegmented.vue'
import TimelineSettingsGroup from './TimelineSettingsGroup.vue'
import TimelineSettingsRow from './TimelineSettingsRow.vue'

const props = defineProps<{
  value: ReturnType<typeof resolveTimelineGrid>
  themeTokens?: TimelineRecipeChartPreview['gridThemeTokens']
  readonly?: boolean
}>()
const emit = defineEmits<{
  change: [path: readonly string[], value: string | number]
}>()
const { t } = useI18n()
const owner = useTimelinePresetOwner()
const id = useId()
const lastColors = shallowReactive(new Map<string, string>())
const defaults = resolveTimelineGrid(undefined)

const lines = computed(() => [
  { id: 'row', path: ['horizontal'], label: t('timelineEditor.grid.rows'), ...props.value.horizontal },
  { id: 'major', path: ['vertical', 'major'], label: t('timelineEditor.grid.major'), ...props.value.vertical.major },
  { id: 'minor', path: ['vertical', 'minor'], label: t('timelineEditor.grid.minor'), ...props.value.vertical.minor },
].map(line => ({
  ...line,
  colorPath: [...line.path, 'color'],
  themeColor: props.themeTokens?.[`--nova-timeline-grid-${line.id}-line`],
  themeWidth: props.themeTokens?.[`--nova-timeline-grid-${line.id}-width`],
})))

const stripes = computed(() => [
  {
    id: 'rowStripe',
    label: t('timelineEditor.grid.rowStripe'),
    color: props.value.horizontal.accent,
    path: ['horizontal', 'accent'],
    themeColor: props.themeTokens?.['--nova-timeline-grid-horizontal-stripe-bg'],
  },
  {
    id: 'timeStripe',
    label: t('timelineEditor.grid.timeStripe'),
    color: props.value.vertical.accent,
    path: ['vertical', 'accent'],
    themeColor: props.themeTokens?.['--nova-timeline-grid-vertical-stripe-bg'],
  },
].map(stripe => ({ ...stripe, width: undefined, themeWidth: undefined })))

const entries = computed(() => [
  ...lines.value.map(line => ({ ...line, path: line.colorPath })),
  ...(props.value.type === 'striped' ? stripes.value : []),
].map((entry) => {
  const color = String(entry.themeColor ?? entry.color)
  const current = timelineColorAppearance(color)
  const hidden = current.opacity === 0
  const defaultColor = entry.id === 'rowStripe'
    ? defaults.horizontal.accent
    : entry.id === 'timeStripe' ? defaults.vertical.accent : defaults.horizontal.color
  const fallback = timelineColorAppearance(defaultColor)
  const hiddenColor = lastColors.get(entry.id)
  const display = hidden ? { ...fallback, hex: color.startsWith('#') ? current.hex : fallback.hex } : current
  const themedWidth = Number(String(entry.themeWidth).replace(/px$/, ''))
  return {
    ...entry,
    color,
    hidden,
    display: hidden && hiddenColor ? timelineColorAppearance(hiddenColor) : display,
    displayWidth: entry.width === undefined ? undefined : Math.max(1, Number.isFinite(themedWidth) ? themedWidth : entry.width),
  }
}))

function setVisibility(entry: typeof entries.value[number], visible: boolean): void {
  if (visible) {
    setColor(entry.path, entry.display.hex, entry.display.opacity)
  }
  else {
    lastColors.set(entry.id, entry.color)
    setColor(entry.path, entry.display.hex, 0)
  }
}

function setColor(path: readonly string[], hex: string, opacity: number): void {
  emit('change', path, writeTimelineColor(hex, opacity))
}

const modeOptions = computed(() => [
  { value: 'plain' as const, label: t('timelineEditor.grid.plain') },
  { value: 'striped' as const, label: t('timelineEditor.grid.striped') },
])
const blocks = computed(() => [
  { id: 'lines', title: t('timelineEditor.grid.lines'), entries: entries.value.slice(0, lines.value.length) },
  { id: 'stripes', title: t('timelineEditor.grid.stripes'), entries: entries.value.slice(lines.value.length) },
].filter(block => block.entries.length))

function setOpacity(entry: typeof entries.value[number], value: number): void {
  if (value === 0) {
    setVisibility(entry, false)
  }
  else {
    setColor(entry.path, entry.display.hex, value * 100)
  }
}

function setWidth(entry: typeof entries.value[number], value: number | null): void {
  if (entry.width !== undefined && value !== null && Number.isFinite(value)) {
    emit('change', [...entry.path.slice(0, -1), 'width'], Math.max(1, value))
  }
}
</script>

<template>
  <div class="grid min-w-0 gap-5">
    <TimelineSettingsGroup>
      <TimelineSettingsRow
        preset-path="options.grid.type" :label="t('timelineEditor.grid.mode')"
      >
        <TimelineSegmented
          :model-value="value.type" :options="modeOptions" :label="t('timelineEditor.grid.mode')" :disabled="readonly"
          @update:model-value="emit('change', ['type'], $event)"
        />
      </TimelineSettingsRow>
    </TimelineSettingsGroup>

    <TimelineSettingsGroup
      v-for="block in blocks" :key="block.id"
      :title="block.title"
    >
      <TimelineSettingsRow
        v-for="entry in block.entries" :key="entry.id"
        :label="entry.label" :hint="entry.themeColor !== undefined || entry.themeWidth !== undefined ? t('timelineEditor.grid.theme') : undefined"
        :for="`${id}-${entry.id}`"
        :preset-owner="owner(`options.grid.${entry.path.join('.')}`) && owner(`options.grid.${[...entry.path.slice(0, -1), 'width'].join('.')}`)"
      >
        <Switch
          :id="`${id}-${entry.id}`"
          :checked="!entry.hidden"
          :disabled="readonly || Boolean(owner(`options.grid.${entry.path.join('.')}`)) || entry.themeColor !== undefined"
          :aria-label="entry.label"
          @update:checked="setVisibility(entry, $event)"
        />
        <ColorOpacityPicker
          :color="entry.display.hex"
          :label="`${entry.label} · ${t('timelineEditor.grid.color')}`"
          :opacity="entry.hidden ? 0 : entry.display.opacity / 100"
          :disabled="readonly || entry.hidden || Boolean(owner(`options.grid.${entry.path.join('.')}`)) || entry.themeColor !== undefined"
          @color="setColor(entry.path, $event, entry.display.opacity)"
          @opacity="setOpacity(entry, $event)"
        />
        <TimelineNumberField
          v-if="entry.width !== undefined"
          class="w-20 @md/settings:w-20" unit="px" min="1" step="0.25"
          :label="`${entry.label} · ${t('timelineEditor.grid.width')}`"
          :model-value="entry.displayWidth"
          :disabled="readonly || entry.hidden || Boolean(owner(`options.grid.${[...entry.path.slice(0, -1), 'width'].join('.')}`)) || entry.themeWidth !== undefined"
          @commit="setWidth(entry, $event)"
        />
        <span v-else class="hidden w-20 shrink-0 @md/settings:block" aria-hidden="true" />
      </TimelineSettingsRow>
    </TimelineSettingsGroup>
  </div>
</template>
