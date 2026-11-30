<script setup lang="ts">
import type { TimelineRecipeChartPreview, TimelineTimeScalePresentation, TimelineTimeScalePreset, TimelineTimeScaleZoomLevel } from '@endge/ui-vue'
import { loadVueModuleTimeline } from '@endge/ui-vue'
import { Clock3, Eye, EyeOff, Palette, Plus, WandSparkles } from 'lucide-vue-next'
import { ContextMenuContent, ContextMenuItem, ContextMenuPortal, ContextMenuRoot, ContextMenuTrigger, PopoverAnchor, PopoverRoot, PopoverTrigger } from 'reka-ui'
import { computed, onScopeDispose, ref, shallowRef, useId, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { useTimelinePreviewEdits } from './timeline-preview-edits'
import { formatTimeScaleWindow, readTimeScaleStep, readTimeScaleWindow, roundTimeScaleWindow, writeTimeScaleStep, writeTimeScaleWindow } from './timeline-time-scale-duration'
import TimelineFieldHelp from './TimelineFieldHelp.vue'
import TimelineRecipePopover from './TimelineRecipePopover.vue'
import TimelineRecipeToolButton from './TimelineRecipeToolButton.vue'
import TimelineSelectField from './TimelineSelectField.vue'
import TimelineTimeScaleAppearance from './TimelineTimeScaleAppearance.vue'
import TimelineTimeScaleLabelInput from './TimelineTimeScaleLabelInput.vue'
import TimelineTimeScaleRuler from './TimelineTimeScaleRuler.vue'

type Level = TimelineTimeScaleZoomLevel
type Line = Omit<Level['major'], 'step'> & { step: string }
interface Draft {
  id: string
  maximum?: string
  preset?: TimelineTimeScalePreset
  presentation?: TimelineTimeScalePresentation
  major: Line
  minor: Line
}
const props = defineProps<{
  presetOwner?: string
  value?: unknown
  inherited?: unknown
  inheritedPreset?: TimelineTimeScalePreset
  inheritedPresentation?: TimelineTimeScalePresentation
  preview?: TimelineRecipeChartPreview
  timezone?: string
  height?: number
  minTickWidth?: number
}>()
const emit = defineEmits<{
  change: [value: Level[] | null | undefined]
  openPreview: []
}>()
const { t, locale: editorLocale } = useI18n()
const id = useId()
const hour = 3_600_000
const kinds = ['major', 'minor'] as const
type Row = typeof kinds[number]
const selectedRow = ref<Row>('major')
const rowLabels = computed(() => ({
  major: t('timelineEditor.timeScale.major'),
  minor: t('timelineEditor.timeScale.minor'),
}))
const toolClass = 'grid size-8 shrink-0 place-items-center rounded-md text-muted-foreground outline-none hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring aria-pressed:bg-primary/10 aria-pressed:text-primary aria-expanded:bg-primary/10 aria-expanded:text-primary disabled:pointer-events-none disabled:opacity-50'
const timeFormat: Intl.DateTimeFormatOptions = { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }
const time = { format: timeFormat, labelTemplate: '{time}' }
const starterLevels: Omit<Draft, 'id'>[] = [
  { maximum: '2h', major: { ...time, step: '1h' }, minor: { ...time, step: '10m' } },
  { maximum: '12h', major: { ...time, step: '6h' }, minor: { ...time, step: '1h' } },
  {
    major: { step: '1d', format: { day: '2-digit', month: 'short' }, labelTemplate: '{day} {month:short}' },
    minor: { ...time, step: '6h' },
  },
]
const runtime = shallowRef<Awaited<ReturnType<typeof loadVueModuleTimeline>>>()
const loadError = ref('')
void loadVueModuleTimeline().then((value) => {
  runtime.value = value
}).catch((cause: unknown) => {
  loadError.value = cause instanceof Error ? cause.message : String(cause)
})

const levels = ref<Draft[]>([])
const selectedId = ref('')
const editingLevelId = ref<string>()
const saved = ref('')
const previewDraft = ref(false)
const previewLevels = shallowRef<Level[]>()
const requestedWindow = ref<number>()
const referenceTime = Date.now()
let nextId = 0

const inheritedLevels = computed(() => readLevels(props.inherited))
const inputLevels = computed(() => readLevels(props.value) ?? (props.value === undefined ? inheritedLevels.value : undefined))
const active = computed(() => levels.value.find(level => level.id === selectedId.value))
const presetOptions = computed(() => [
  { value: 'calendar', label: t('timelineEditor.fields.calendar') },
  { value: 'ticks', label: t('timelineEditor.fields.ticks') },
  { value: 'bands', label: t('timelineEditor.fields.bands') },
  { value: 'minimal', label: t('timelineEditor.fields.minimal') },
])
const effectivePreset = computed(() => active.value?.preset ?? props.inheritedPreset ?? 'calendar')
const effectivePresentation = computed(() => ({ ...props.inheritedPresentation, ...active.value?.presentation }))
const visibleRows = computed(() => ({
  major: active.value?.major.visible !== false,
  minor: active.value?.minor.visible ?? effectivePreset.value !== 'minimal',
}))
const minorLabels = computed(() => active.value?.minor.visible ?? effectivePresentation.value.showMinorLabels ?? false)

const locale = computed(() => props.preview?.timeScaleLocale ?? editorLocale.value)
const timezone = computed(() => props.timezone ?? props.preview?.markerTimezone ?? 'UTC')
const previewWindow = computed(() => props.preview?.timeScaleWindowMs?.value)
const previewWindowLabel = computed(() => previewWindow.value
  ? formatTimeScaleWindow(previewWindow.value, editorLocale.value, 2)
  : undefined)
const sampleTime = computed(() => {
  const range = props.preview?.timeScaleRange?.value
  return range ? range.start + (range.end - range.start) / 2 : referenceTime
})
const sampleWindow = computed(() => windowForLevel(active.value))
const sampleStart = computed(() => previewWindow.value === sampleWindow.value ? props.preview?.timeScaleRange?.value?.start : undefined)
const serialized = computed(() => JSON.stringify(levels.value))
const dirty = computed(() => serialized.value !== saved.value)
const checked = computed(() => {
  try {
    const sorted = levels.value.map(level => ({
      ...(level.maximum === undefined ? {} : { maxVisibleDurationMs: readTimeScaleWindow(level.maximum) }),
      ...(level.preset ? { preset: level.preset } : {}),
      ...(level.presentation ? { presentation: level.presentation } : {}),
      major: { ...level.major, step: readTimeScaleStep(level.major.step) },
      minor: { ...level.minor, step: readTimeScaleStep(level.minor.step) },
    }))
    if (levels.value.some((level, index) => level.maximum !== undefined && sorted[index]?.maxVisibleDurationMs === undefined)) {
      return { error: t('timelineEditor.timeScale.thresholdError') }
    }
    sorted.sort((a, b) => (a.maxVisibleDurationMs ?? Infinity) - (b.maxVisibleDurationMs ?? Infinity))
    if (sorted.some((level, index) => level.maxVisibleDurationMs !== undefined && sorted[index - 1]?.maxVisibleDurationMs === level.maxVisibleDurationMs)) {
      return { error: t('timelineEditor.timeScale.duplicateThreshold') }
    }
    if (sorted.some(level => !level.major.step || !level.minor.step)) {
      return { error: t('timelineEditor.timeScale.stepError') }
    }
    if (levels.value.some(level => kinds.some(kind => badTemplate(level[kind])))) {
      return { error: t('timelineEditor.timeScale.templateError') }
    }
    return { levels: runtime.value?.normalizeTimelineTimeScaleZoomLevels(sorted) }
  }
  catch (cause) {
    return { error: cause instanceof Error ? cause.message : String(cause) }
  }
})
const canAddPreviewLevel = computed(() => !props.presetOwner && Boolean(checked.value.levels && previewWindow.value && props.preview?.timeScaleManualZoom?.value))

watch([() => JSON.stringify(props.value), () => JSON.stringify(props.inherited)], ([value], [previousValue]) => {
  if (value === previousValue && levels.value.length > 0 && (props.value !== undefined || dirty.value)) {
    return
  }
  const incoming = inputLevels.value
  if (incoming && JSON.stringify(incoming) === JSON.stringify(checked.value.levels)) {
    saved.value = serialized.value
    return
  }
  const index = Math.max(0, levels.value.findIndex(level => level.id === selectedId.value))
  levels.value = makeDraft(incoming)
  selectedId.value = levels.value[Math.min(index, levels.value.length - 1)]!.id
  saved.value = serialized.value
  previewDraft.value = false
}, { immediate: true })

watch([checked, previewDraft], ([state, enabled]) => {
  if (!enabled || state.levels) {
    previewLevels.value = enabled ? state.levels : undefined
  }
})
watch([() => checked.value.levels, dirty], ([valid, changed]) => {
  if (!valid || !changed) {
    return
  }
  if (JSON.stringify(valid) === JSON.stringify(props.value)) {
    saved.value = serialized.value
  }
  else {
    emit('change', valid)
  }
}, { flush: 'post' })
const previewEdits = useTimelinePreviewEdits()
const previewEditing = () => previewEdits?.active.value
const previewApplied = () => previewEdits?.applied.value
watch([() => props.preview?.setTimeScalePreviewLevels, previewLevels, previewEditing, previewApplied], ([set, draft, editing, applied], [previous, , , previousApplied]) => {
  if (previous !== set) {
    previous?.(undefined)
  }
  if (!editing || applied !== previousApplied) {
    set?.(draft)
  }
}, { flush: 'post' })
watch([() => props.preview?.focusTimeScaleWindow, requestedWindow, previewEditing], ([focus, duration, editing]) => {
  if (!editing && focus && duration !== undefined) {
    focus(duration)
    requestedWindow.value = undefined
  }
}, { flush: 'post' })
onScopeDispose(() => props.preview?.setTimeScalePreviewLevels?.(undefined))

function readLevels(value: unknown): Level[] | undefined {
  if (Array.isArray(value) && value.length && value.every(level => level?.major?.step && level.major.format && level?.minor?.step && level.minor.format)) {
    return value as Level[]
  }
}

function makeDraft(source?: Level[]): Draft[] {
  const incoming: Omit<Draft, 'id'>[] = source?.map(level => ({
    maximum: level.maxVisibleDurationMs === undefined ? undefined : writeTimeScaleWindow(level.maxVisibleDurationMs),
    preset: level.preset,
    presentation: level.presentation,
    major: { ...level.major, step: writeTimeScaleStep(level.major.step) },
    minor: { ...level.minor, step: writeTimeScaleStep(level.minor.step) },
  })) ?? starterLevels
  return incoming.map(level => ({ ...level, id: String(nextId++), major: { ...level.major }, minor: { ...level.minor } }))
}

function localDuration(ms: number): string {
  return formatTimeScaleWindow(ms, editorLocale.value)
}

function limit(level: Draft | undefined): number | undefined {
  return level?.maximum === undefined ? undefined : readTimeScaleWindow(level.maximum)
}

function levelTitle(level: Draft, index: number): string {
  const upper = limit(level)
  const lower = limit(levels.value[index - 1])
  if (upper !== undefined) {
    return lower === undefined
      ? t('timelineEditor.timeScale.upTo', { duration: localDuration(upper) })
      : `${localDuration(lower)} – ${localDuration(upper)}`
  }
  if (level.maximum !== undefined) {
    return t('timelineEditor.timeScale.threshold')
  }
  return lower === undefined ? t('timelineEditor.timeScale.allWindows') : t('timelineEditor.timeScale.over', { duration: localDuration(lower) })
}

function selectLevel(value: string | number): void {
  selectedId.value = String(value)
  previewSelectedLevel(true)
}

function openLevelEditor(level: Draft): void {
  if (props.presetOwner || level.maximum === undefined) {
    return
  }
  if (selectedId.value !== level.id) {
    selectLevel(level.id)
  }
  editingLevelId.value = level.id
}

function previewSelectedLevel(open = false): void {
  previewDraft.value = true
  if (!active.value || !checked.value.levels) {
    return
  }
  const requested = windowForLevel(active.value)
  requestedWindow.value = open || requested !== previewWindow.value ? requested : undefined
  if (open || requestedWindow.value !== undefined) {
    emit('openPreview')
  }
}

function windowForLevel(level: Draft | undefined): number {
  const index = level ? levels.value.indexOf(level) : -1
  const lower = limit(levels.value[index - 1]) ?? 0
  const upper = limit(level)
  const visible = previewWindow.value
  if (visible !== undefined && visible > lower && (upper === undefined || visible <= upper)) {
    return visible
  }
  return upper ?? Math.min(Number.MAX_SAFE_INTEGER, lower + Math.max(hour, Math.round(lower / 2)))
}

function updateMaximum(level: Draft, value: string | number): void {
  level.maximum = String(value)
  previewDraft.value = true
}

function sortDraft(): void {
  if (!levels.value.some(level => level.maximum !== undefined && limit(level) === undefined)) {
    levels.value.sort((a, b) => (limit(a) ?? Infinity) - (limit(b) ?? Infinity))
  }
}

function insertLevel(maximum: number, source: Draft): void {
  const index = levels.value.findIndex(level => (limit(level) ?? Infinity) >= maximum)
  const existing = levels.value[index]
  if (!existing) {
    return
  }
  if (limit(existing) === maximum) {
    selectLevel(existing.id)
    return
  }
  const level = {
    ...source,
    id: String(nextId++),
    maximum: writeTimeScaleWindow(maximum),
    major: { ...source.major },
    minor: { ...source.minor },
  }
  levels.value.splice(index, 0, level)
  selectLevel(level.id)
}

function addLevel(): void {
  const source = active.value
  if (!source) {
    return
  }
  const previous = limit(levels.value.at(-2)) ?? 0
  const maximum = Math.min(Number.MAX_SAFE_INTEGER, previous + Math.max(hour, Math.round(previous / 2)))
  insertLevel(maximum, source)
}

function addPreviewLevel(): void {
  const duration = previewWindow.value
  if (!canAddPreviewLevel.value || duration === undefined) {
    return
  }
  const source = levels.value.find(level => (limit(level) ?? Infinity) >= duration)
  if (source) {
    insertLevel(Math.min(limit(source) ?? Number.MAX_SAFE_INTEGER, roundTimeScaleWindow(duration)), source)
  }
}

function removeLevel(level: Draft): void {
  const index = levels.value.indexOf(level)
  if (index < 0 || levels.value.length < 2) {
    return
  }
  levels.value.splice(index, 1)
  if (level.maximum === undefined) {
    levels.value.at(-1)!.maximum = undefined
  }
  if (selectedId.value === level.id) {
    selectLevel(levels.value[Math.min(index, levels.value.length - 1)]!.id)
  }
  else {
    previewSelectedLevel()
  }
}

function enableAutomaticLevels(): void {
  levels.value = makeDraft()
  selectedId.value = levels.value[0]!.id
  saved.value = serialized.value
  previewDraft.value = false
  requestedWindow.value = undefined
  emit('change', null)
}

function formatTemplate(template: string, instant = sampleTime.value): string {
  return runtime.value?.createTimelineTimeScaleLabelFormatter(template, locale.value, timezone.value)(instant) ?? ''
}

function badTemplate(line: Line): boolean {
  if (line.labelTemplate === undefined) {
    return false
  }
  try {
    runtime.value?.createTimelineTimeScaleLabelFormatter(line.labelTemplate, locale.value, timezone.value)
    return false
  }
  catch {
    return true
  }
}

function sample(line: Line, instant = sampleTime.value): string {
  try {
    return line.labelTemplate === undefined
      ? new Intl.DateTimeFormat(locale.value, { ...line.format, timeZone: timezone.value }).format(instant)
      : formatTemplate(line.labelTemplate, instant)
  }
  catch {
    return ''
  }
}

function formatDivision(row: Row, instant: number): string {
  return active.value ? sample(active.value[row], instant) : ''
}

function toggleSelectedRow(level: Draft): void {
  const row = selectedRow.value
  level[row].visible = !visibleRows.value[row]
  previewSelectedLevel()
}

function updatePresentation(level: Draft, presentation: TimelineTimeScalePresentation | undefined): void {
  level.presentation = presentation
  previewSelectedLevel()
}

defineExpose({ addPreviewLevel, canAddPreviewLevel, previewWindowLabel })
</script>

<template>
  <div class="grid min-w-0 gap-2">
    <p v-if="presetOwner" class="mb-2 text-xs text-muted-foreground">
      {{ t('timelineEditor.presets.managed', { name: presetOwner }) }}
    </p>
    <TooltipProvider>
      <Tabs :model-value="selectedId" activation-mode="manual" class="min-w-0 gap-2" @update:model-value="selectLevel">
        <div class="flex min-w-0 items-center gap-1">
          <TabsList :aria-label="t('timelineEditor.timeScale.levels')" class="min-w-0 max-w-full justify-start overflow-x-auto">
            <PopoverRoot
              v-for="(level, index) in levels" :key="level.id" :open="editingLevelId === level.id"
              @update:open="!$event && editingLevelId === level.id && (editingLevelId = undefined)"
            >
              <ContextMenuRoot>
                <ContextMenuTrigger as-child>
                  <PopoverAnchor as-child>
                    <TabsTrigger
                      :value="level.id"
                      class="flex-none text-xs data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"
                      @click="selectedId === level.id && selectLevel(level.id)"
                      @dblclick="openLevelEditor(level)"
                    >
                      {{ levelTitle(level, index) }}
                    </TabsTrigger>
                  </PopoverAnchor>
                </ContextMenuTrigger>
                <ContextMenuPortal v-if="!presetOwner">
                  <ContextMenuContent
                    class="z-[10002] min-w-28 rounded-md border bg-popover p-1 text-popover-foreground shadow-md"
                    @close-auto-focus="editingLevelId === level.id && $event.preventDefault()"
                  >
                    <ContextMenuItem
                      v-if="level.maximum !== undefined"
                      class="cursor-pointer rounded px-2 py-1.5 text-sm outline-none data-[highlighted]:bg-accent"
                      @select="openLevelEditor(level)"
                    >
                      {{ t('timelineEditor.timeScale.editLevel') }}
                    </ContextMenuItem>
                    <ContextMenuItem
                      :disabled="levels.length < 2"
                      class="cursor-pointer rounded px-2 py-1.5 text-sm text-destructive outline-none data-[highlighted]:bg-destructive/10 data-[disabled]:pointer-events-none data-[disabled]:opacity-50"
                      @select="removeLevel(level)"
                    >
                      {{ t('common.delete') }}
                    </ContextMenuItem>
                  </ContextMenuContent>
                </ContextMenuPortal>
              </ContextMenuRoot>
              <TimelineRecipePopover
                v-if="!presetOwner && level.maximum !== undefined"
                :side-flip="true" :aria-label="t('timelineEditor.timeScale.threshold')" class="w-52"
              >
                <div class="grid gap-1 text-sm">
                  <label :for="`${id}-threshold-${level.id}`">{{ t('timelineEditor.timeScale.threshold') }}</label>
                  <div class="flex min-w-0 items-center gap-1">
                    <Input
                      :id="`${id}-threshold-${level.id}`"
                      :model-value="level.maximum" placeholder="12h" class="h-8 min-w-0 bg-background font-mono text-xs"
                      :aria-invalid="limit(level) === undefined" @update:model-value="updateMaximum(level, $event)" @blur="sortDraft"
                      @keydown.enter.prevent="checked.levels && (editingLevelId = undefined)"
                    />
                    <TimelineFieldHelp :hint="t('timelineEditor.timeScale.windowHint')" />
                  </div>
                </div>
              </TimelineRecipePopover>
            </PopoverRoot>
          </TabsList>
          <Tooltip>
            <TooltipTrigger as-child>
              <Button
                type="button" size="icon" variant="ghost" class="size-8 shrink-0"
                :aria-label="t('timelineEditor.timeScale.addLevel')" :disabled="Boolean(presetOwner) || !checked.levels" @click="addLevel"
              >
                <Plus class="size-4" aria-hidden="true" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>{{ t('timelineEditor.timeScale.addLevel') }}</TooltipContent>
          </Tooltip>
        </div>

        <TabsContent v-if="active" :key="active.id" :value="active.id" class="grid min-w-0 gap-2">
          <div class="grid min-w-0 gap-2 rounded-lg border bg-muted/30 bg-[radial-gradient(var(--border)_1px,transparent_1px)] bg-[size:12px_12px] p-2">
            <div class="flex min-h-10 min-w-0 flex-wrap items-center gap-1 rounded-md border bg-background p-1">
              <TimelineSelectField
                :model-value="effectivePreset" :options="presetOptions" :label="t('timelineEditor.fields.timeScalePreset')"
                :disabled="Boolean(presetOwner)" class="w-32 @md/settings:w-32"
                @update:model-value="active.preset = $event as TimelineTimeScalePreset; previewSelectedLevel()"
              />
              <span class="mx-0.5 h-5 w-px shrink-0 bg-border" aria-hidden="true" />
              <TimelineRecipeToolButton
                :label="visibleRows[selectedRow] ? t('timelineEditor.timeScale.hideRow') : t('timelineEditor.timeScale.showRow')"
                :class="toolClass" :disabled="Boolean(presetOwner)" :aria-pressed="!visibleRows[selectedRow]"
                @click="toggleSelectedRow(active)"
              >
                <component :is="visibleRows[selectedRow] ? Eye : EyeOff" class="size-4" aria-hidden="true" />
              </TimelineRecipeToolButton>
              <PopoverRoot>
                <PopoverTrigger as-child>
                  <TimelineRecipeToolButton :label="t('timelineEditor.timeScale.divisionSettings')" :class="toolClass" :disabled="Boolean(presetOwner)">
                    <Clock3 class="size-4" aria-hidden="true" />
                  </TimelineRecipeToolButton>
                </PopoverTrigger>
                <TimelineRecipePopover :side-flip="true" :aria-label="rowLabels[selectedRow]" class="w-80">
                  <h3 class="px-0.5 text-sm font-semibold">
                    {{ rowLabels[selectedRow] }}
                  </h3>
                  <div class="grid grid-cols-[minmax(0,1fr)_5rem_auto] items-center gap-2 text-sm">
                    <label :for="`${id}-interval`">{{ t('timelineEditor.timeScale.interval') }}</label>
                    <Input
                      :id="`${id}-interval`"
                      :model-value="active[selectedRow].step" :placeholder="selectedRow === 'major' ? '3h' : '1h'"
                      class="h-8 bg-background px-2 font-mono text-xs"
                      :aria-invalid="!readTimeScaleStep(active[selectedRow].step)"
                      @update:model-value="active[selectedRow].step = String($event); previewSelectedLevel()"
                    />
                    <TimelineFieldHelp :hint="t('timelineEditor.timeScale.unitsHint')" />
                  </div>
                  <div class="grid grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)] items-start gap-2 border-t pt-1.5">
                    <span class="flex min-h-8 items-center text-sm">{{ t('timelineEditor.timeScale.template') }}</span>
                    <TimelineTimeScaleLabelInput
                      :label="t('timelineEditor.timeScale.template')" :model-value="active[selectedRow].labelTemplate"
                      :sample="sample(active[selectedRow])" :invalid="badTemplate(active[selectedRow])" :format-template="formatTemplate"
                      @update:model-value="active[selectedRow].labelTemplate = $event; previewSelectedLevel()"
                    />
                  </div>
                </TimelineRecipePopover>
              </PopoverRoot>
              <PopoverRoot v-if="effectivePreset === 'calendar' || effectivePreset === 'bands'">
                <PopoverTrigger as-child>
                  <TimelineRecipeToolButton :label="t('timelineEditor.timeScale.appearance')" :class="toolClass" :disabled="Boolean(presetOwner)">
                    <Palette class="size-4" aria-hidden="true" />
                  </TimelineRecipeToolButton>
                </PopoverTrigger>
                <TimelineRecipePopover :side-flip="true" :aria-label="t('timelineEditor.timeScale.appearance')" class="w-80">
                  <TimelineTimeScaleAppearance
                    :preset="effectivePreset" :local="active.presentation" :inherited="inheritedPresentation" :preview="preview" level
                    @change="updatePresentation(active, $event)"
                  />
                </TimelineRecipePopover>
              </PopoverRoot>
            </div>
            <TimelineTimeScaleRuler
              :selected="selectedRow" :labels="rowLabels" :visible-rows="visibleRows" :minor-labels="minorLabels"
              :steps="{ major: active.major.step, minor: active.minor.step }"
              :preset="effectivePreset" :presentation="effectivePresentation" :timezone="timezone" :time="sampleTime"
              :start="sampleStart" :duration="sampleWindow" :height="height" :min-tick-width="minTickWidth" :format="formatDivision"
              @select="selectedRow = $event"
            />
          </div>
        </TabsContent>
      </Tabs>

      <p v-if="loadError || checked.error" role="alert" class="text-xs text-destructive">
        {{ loadError || checked.error }}
      </p>
      <Tooltip v-if="!presetOwner && inheritedLevels && value !== null">
        <TooltipTrigger as-child>
          <Button type="button" size="icon" variant="ghost" class="size-8" :aria-label="t('timelineEditor.timeScale.automatic')" @click="enableAutomaticLevels">
            <WandSparkles class="size-4" aria-hidden="true" />
          </Button>
        </TooltipTrigger>
        <TooltipContent>{{ t('timelineEditor.timeScale.automatic') }}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  </div>
</template>
