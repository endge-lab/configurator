<script setup lang="ts">
import type { TimelineRecipeChartPreview } from '@endge/ui-vue'
import { Circle, ClockFading, Droplet, Eye, EyeOff, Plus, Scaling, Square, Trash2, Triangle } from 'lucide-vue-next'
import { PopoverRoot, PopoverTrigger } from 'reka-ui'
import { computed, ref, useId } from 'vue'
import { useI18n } from 'vue-i18n'
import { Switch } from '@/components/ui/switch'
import { TooltipProvider } from '@/components/ui/tooltip'
import { useTimelinePresetOwner } from './timeline-preset-settings'
import TimelineColorField from './TimelineColorField.vue'
import TimelineNumberField from './TimelineNumberField.vue'
import TimelineRecipePopover from './TimelineRecipePopover.vue'
import TimelineRecipeToolButton from './TimelineRecipeToolButton.vue'
import TimelineSegmented from './TimelineSegmented.vue'
import TimelineSettingsRow from './TimelineSettingsRow.vue'

type ScrollOptions = NonNullable<NonNullable<TimelineRecipeChartPreview['presetOptions']>['scroll']>
type Appearance = NonNullable<ScrollOptions['appearance']>
type Gradient = Required<Extract<NonNullable<Appearance['thumbFill']>, object>>
type Bar = 'horizontal' | 'mainVertical'
type Edge = 'start' | 'end'
type Part = 'track' | 'thumb' | Edge
type Grip = NonNullable<NonNullable<NonNullable<Appearance['grips']>[Bar]>[Edge]>

const props = defineProps<{ local: ScrollOptions, effective: ScrollOptions }>()
const emit = defineEmits<{ change: [value: ScrollOptions] }>()
const { t } = useI18n()
const owner = useTimelinePresetOwner()
const bar = ref<Bar>('horizontal')
const idlePreview = ref(false)
const part = ref<Part>('thumb')
const idleInputId = useId()
const draftIdleOpacity = ref<number>()

const appearancePath = 'options.scroll.appearance'
const fillPath = `${appearancePath}.thumbFill`
const toolClass = 'grid size-7 shrink-0 place-items-center rounded text-muted-foreground outline-none hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring aria-expanded:bg-primary/10 aria-expanded:text-primary disabled:opacity-50'
const previewButtonClass = 'absolute inset-0 grid place-items-center rounded-sm outline-none enabled:hover:bg-primary/5 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary'
const defaultThumb = '#73add5'
const activeThumb = '#3d89c7'
const defaultIdleOpacity = 0.18
const edgeKeys = ['start', 'end'] as const

const bars = [
  { value: 'horizontal', key: 'horizontalBarEnabled' },
  { value: 'mainVertical', key: 'mainVerticalBarEnabled' },
] as const
const selectedBar = computed(() => bar.value === 'horizontal' ? bars[0] : bars[1])
const horizontal = computed(() => bar.value === 'horizontal')
const selectedEdge = computed(() => part.value === 'start' || part.value === 'end' ? part.value : undefined)
const barOwner = computed(() => owner(`options.scroll.${selectedBar.value.key}`)
  ?? (horizontal.value ? undefined : owner('options.scroll.ungroupedVerticalBarEnabled')))
const barEnabled = computed(() => isBarEnabled(selectedBar.value))
const grip = computed(() => selectedEdge.value ? gripStyle(bar.value, selectedEdge.value) : undefined)
const gripIcons = { circle: Circle, square: Square, triangle: Triangle }
const gripShapes = computed(() => [
  { value: 'circle', label: t('timelineEditor.scrollbars.circle'), icon: Circle },
  { value: 'square', label: t('timelineEditor.scrollbars.square'), icon: Square },
  { value: 'triangle', label: t('timelineEditor.scrollbars.triangle'), icon: Triangle },
] as const)

const appearance = computed(() => ({
  trackVisible: true,
  idleTrackOpacity: 0,
  activeTrackOpacity: 0.4,
  idleThumbOpacity: defaultIdleOpacity,
  activeThumbOpacity: 1,
  idleTransitionMs: 200,
  thickness: 12,
  trackColor: '#7394a6',
  ...props.effective.appearance,
}))
const gradient = computed<Gradient | undefined>(() => {
  const fill = appearance.value.thumbFill
  if (typeof fill === 'object' && fill?.type === 'linear-gradient') {
    return { type: fill.type, from: fill.from ?? defaultThumb, to: fill.to ?? activeThumb, angle: fill.angle ?? 0 }
  }
  return undefined
})
const solidColor = computed(() => {
  const fill = appearance.value.thumbFill
  return typeof fill === 'string' ? fill : gradient.value?.from ?? defaultThumb
})
const radius = computed(() => appearance.value.radius ?? (horizontal.value ? 6 : 5))
const gradientBackground = computed(() => gradient.value
  ? `linear-gradient(${gradient.value.angle + 90}deg, ${gradient.value.from}, ${gradient.value.to})`
  : undefined)

const fillOptions = computed(() => [
  { value: 'solid', label: t('timelineEditor.scrollbars.solid') },
  { value: 'gradient', label: t('timelineEditor.scrollbars.gradient') },
] as const)
const measurements = computed(() => [
  { key: 'thickness', min: 8, max: 32, label: t('timelineEditor.scrollbars.thickness') },
  { key: 'radius', min: 0, max: 32, label: t('timelineEditor.appearance.radiusLabel') },
] as const)
const gradientColors = computed(() => [
  { key: 'from', label: t('timelineEditor.recipes.gradientFrom') },
  { key: 'to', label: t('timelineEditor.recipes.gradientTo') },
] as const)
const opacityKey = computed(() => part.value === 'track' ? 'activeTrackOpacity' : 'activeThumbOpacity')
const colorToolTitle = computed(() => grip.value
  ? t('timelineEditor.scrollbars.gripColor')
  : part.value === 'track' ? t('timelineEditor.scrollbars.trackColor') : t('timelineEditor.scrollbars.thumbFill'))
const fillModeOwner = computed(() => owner(fillPath) ?? owner(`${fillPath}.from`) ?? owner(`${fillPath}.to`) ?? owner(`${fillPath}.angle`))
const idleOpacity = computed(() => draftIdleOpacity.value ?? appearance.value.idleOpacity ?? bounded(
  appearance.value.activeThumbOpacity > 0
    ? appearance.value.idleThumbOpacity / appearance.value.activeThumbOpacity
    : appearance.value.activeTrackOpacity > 0 ? appearance.value.idleTrackOpacity / appearance.value.activeTrackOpacity : 1,
  0,
  1,
))
const sharedIdleAppearance = computed(() => draftIdleOpacity.value !== undefined || appearance.value.idleOpacity !== undefined)
const fadeDuration = computed(() => idleOpacity.value > 0 && idleOpacity.value < 1 ? appearance.value.idleTransitionMs : 0)
const previewOpacity = computed(() => {
  const style = appearance.value
  const idle = idlePreview.value
  const ratio = idle && sharedIdleAppearance.value ? idleOpacity.value : 1
  const track = idle && !sharedIdleAppearance.value ? style.idleTrackOpacity : style.activeTrackOpacity
  const thumb = idle && !sharedIdleAppearance.value ? style.idleThumbOpacity : style.activeThumbOpacity
  return {
    track: style.trackVisible ? bounded(track, 0, 1) * ratio : 0,
    thumb: bounded(thumb, 0, 1) * ratio,
  }
})
const previewTransition = computed(() => idlePreview.value && draftIdleOpacity.value === undefined && sharedIdleAppearance.value
  ? `${fadeDuration.value}ms`
  : '0ms')
const thickness = computed(() => bounded(appearance.value.thickness, 8, 32))
const previewTasks = [
  [{ start: 8, width: 25 }, { start: 48, width: 34 }],
  [{ start: 22, width: 40 }, { start: 73, width: 18 }],
  [{ start: 5, width: 23 }, { start: 40, width: 31 }],
]

function bounded(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value))
}

function setAppearance(patch: Appearance): void {
  const changes = Object.entries(patch).filter(([key]) => !owner(`${appearancePath}.${key}`))
  if (!changes.length) {
    return
  }
  const next = { ...props.local.appearance, ...Object.fromEntries(changes) }
  const value = Object.fromEntries(Object.entries(next).filter(([, entry]) => entry !== undefined))
  emit('change', { ...props.local, appearance: Object.keys(value).length ? value : undefined })
}

function updateIdleOpacity(event: Event, commit: boolean): void {
  const value = (100 - Number((event.target as HTMLInputElement).value)) / 100
  if (commit) {
    setAppearance({ idleOpacity: value })
    draftIdleOpacity.value = undefined
  }
  else {
    draftIdleOpacity.value = value
  }
}

function setFillMode(value: 'solid' | 'gradient'): void {
  setAppearance({
    thumbFill: value === 'solid'
      ? solidColor.value
      : gradient.value ?? { type: 'linear-gradient', from: solidColor.value, to: activeThumb, angle: 0 },
  })
}

function setGradient(patch: Partial<Gradient>): void {
  if (gradient.value) {
    const local = props.local.appearance?.thumbFill
    setAppearance({ thumbFill: { ...gradient.value, ...(typeof local === 'object' ? local : undefined), ...patch } })
  }
}

function isBarEnabled(axis: typeof bars[number]): boolean {
  return props.effective[axis.key] !== false
}

function toggleBar(): void {
  const enabled = !barEnabled.value
  if (!barOwner.value) {
    emit('change', horizontal.value
      ? { ...props.local, horizontalBarEnabled: enabled }
      : { ...props.local, mainVerticalBarEnabled: enabled, ungroupedVerticalBarEnabled: enabled })
  }
}

function edgeEnabled(axis: Bar, edge: Edge): boolean {
  return props.effective.resize?.[axis]?.[edge] !== false
}

const trackName = computed(() => t('timelineEditor.scrollbars.track'))
const thumbName = computed(() => t('timelineEditor.scrollbars.thumb'))
const edgeNames = computed(() => ({
  horizontal: { start: t('timelineEditor.scrollbars.leftGrip'), end: t('timelineEditor.scrollbars.rightGrip') },
  mainVertical: { start: t('timelineEditor.scrollbars.upperGrip'), end: t('timelineEditor.scrollbars.lowerGrip') },
}))

function partName(axis: Bar, target: Part): string {
  return target === 'track' ? trackName.value : target === 'thumb' ? thumbName.value : edgeNames.value[axis][target]
}

function previewLabel(axis: Bar, target: Part): string {
  const label = axis === 'horizontal' ? t('timelineEditor.scrollbars.horizontal') : t('timelineEditor.scrollbars.vertical')
  const name = partName(axis, target)
  return target !== 'track' && target !== 'thumb' && !edgeEnabled(axis, target)
    ? t('timelineEditor.scrollbars.addGrip', { edge: name })
    : `${label} · ${name}`
}

function edgeOwner(axis: Bar, edge: Edge): string | undefined {
  return owner(`options.scroll.resize.${axis}.${edge}`)
}

function gripPath(edge: Edge): string {
  return `${appearancePath}.grips.${bar.value}.${edge}`
}

function gripStyle(axis: Bar, edge: Edge): Required<Grip> {
  return { shape: 'circle', size: 6.4, color: '#ffffff', ...appearance.value.grips?.[axis]?.[edge] }
}

function setGrip(edge: Edge, patch: Grip): void {
  const axis = bar.value
  const grips = props.local.appearance?.grips
  setAppearance({ grips: { ...grips, [axis]: { ...grips?.[axis], [edge]: { ...grips?.[axis]?.[edge], ...patch } } } })
}

function setEdge(axis: Bar, edge: Edge, enabled: boolean): void {
  if (edgeOwner(axis, edge)) {
    return
  }
  const resize = props.local.resize
  emit('change', { ...props.local, resize: { ...resize, [axis]: { ...resize?.[axis], [edge]: enabled } } })
  part.value = enabled ? edge : 'thumb'
}

function selectPart(axis: Bar, next: Part): void {
  bar.value = axis
  part.value = next
  if ((next === 'start' || next === 'end') && !edgeEnabled(axis, next)) {
    setEdge(axis, next, true)
  }
}

function selected(axis: Bar, target: Part): boolean {
  return !idlePreview.value && bar.value === axis && part.value === target
}

function barShape(axis: Bar) {
  return {
    width: axis === 'horizontal' ? '100%' : `${thickness.value}px`,
    height: axis === 'horizontal' ? `${thickness.value}px` : '100%',
    borderRadius: `${Math.max(0, appearance.value.radius ?? (axis === 'horizontal' ? 6 : 5))}px`,
    transitionDuration: previewTransition.value,
  }
}

function gripShape(axis: Bar, edge: Edge) {
  const { shape, size, color } = gripStyle(axis, edge)
  const dimension = Math.min(thickness.value, Math.max(1, size))
  return {
    width: `${dimension}px`,
    height: `${dimension}px`,
    backgroundColor: color,
    borderRadius: shape === 'circle' ? '100%' : '0',
    clipPath: shape === 'triangle' ? 'polygon(50% 0%, 100% 100%, 0% 100%)' : undefined,
    transitionDuration: previewTransition.value,
  }
}
</script>

<template>
  <TooltipProvider disable-hoverable-content>
    <div class="grid w-full min-w-0 gap-2 rounded-lg border bg-muted/30 p-2">
      <div class="flex min-h-9 min-w-0 flex-wrap items-center gap-1 rounded-md border bg-background p-1">
        <template v-if="!idlePreview">
          <template v-if="selectedEdge && grip && barEnabled">
            <PopoverRoot :key="`grip-shape-${bar}-${selectedEdge}`">
              <PopoverTrigger as-child>
                <TimelineRecipeToolButton :label="$t('timelineEditor.scrollbars.gripShape')" :class="toolClass">
                  <component :is="gripIcons[grip.shape]" class="size-4" aria-hidden="true" />
                </TimelineRecipeToolButton>
              </PopoverTrigger>
              <TimelineRecipePopover :side-flip="true">
                <TimelineSegmented
                  :label="$t('timelineEditor.scrollbars.gripShape')" :options="gripShapes" :model-value="grip.shape"
                  :disabled="Boolean(owner(`${gripPath(selectedEdge)}.shape`))" icon-only
                  @update:model-value="setGrip(selectedEdge, { shape: $event })"
                />
              </TimelineRecipePopover>
            </PopoverRoot>
            <PopoverRoot :key="`grip-color-${bar}-${selectedEdge}`">
              <PopoverTrigger as-child>
                <TimelineRecipeToolButton :label="colorToolTitle" :class="toolClass">
                  <span class="size-4 rounded-[3px] border border-foreground/15" :style="{ background: grip.color }" aria-hidden="true" />
                </TimelineRecipeToolButton>
              </PopoverTrigger>
              <TimelineRecipePopover :side-flip="true" class="w-56 [&_.timeline-settings-row]:grid-cols-[minmax(0,1fr)_auto] [&_.timeline-settings-row]:items-center">
                <TimelineSettingsRow :label="colorToolTitle" :preset-path="`${gripPath(selectedEdge)}.color`">
                  <TimelineColorField class="w-24" :model-value="grip.color" :label="colorToolTitle" @change="setGrip(selectedEdge, { color: $event })" />
                </TimelineSettingsRow>
              </TimelineRecipePopover>
            </PopoverRoot>
            <PopoverRoot :key="`grip-size-${bar}-${selectedEdge}`">
              <PopoverTrigger as-child>
                <TimelineRecipeToolButton :label="$t('timelineEditor.scrollbars.gripSize')" :class="toolClass">
                  <Scaling class="size-4" aria-hidden="true" />
                </TimelineRecipeToolButton>
              </PopoverTrigger>
              <TimelineRecipePopover :side-flip="true" class="w-56 [&_.timeline-settings-row]:grid-cols-[minmax(0,1fr)_auto] [&_.timeline-settings-row]:items-center">
                <TimelineSettingsRow :label="$t('timelineEditor.scrollbars.gripSize')" :preset-path="`${gripPath(selectedEdge)}.size`">
                  <TimelineNumberField
                    class="w-20" unit="px" :min="1" :max="32" :model-value="grip.size" :label="$t('timelineEditor.scrollbars.gripSize')"
                    @commit="setGrip(selectedEdge, { size: bounded($event ?? 6.4, 1, 32) })"
                  />
                </TimelineSettingsRow>
              </TimelineRecipePopover>
            </PopoverRoot>
            <TimelineRecipeToolButton
              :label="$t('timelineEditor.scrollbars.removeGrip')" :class="toolClass" :disabled="Boolean(edgeOwner(bar, selectedEdge))"
              @click="setEdge(bar, selectedEdge, false)"
            >
              <Trash2 class="size-4" aria-hidden="true" />
            </TimelineRecipeToolButton>
          </template>
          <template v-else-if="barEnabled">
            <PopoverRoot :key="`color-${part}`">
              <PopoverTrigger as-child>
                <TimelineRecipeToolButton :label="colorToolTitle" :class="toolClass">
                  <span
                    class="size-4 rounded-[3px] border border-foreground/15" aria-hidden="true"
                    :style="{ background: part === 'track' ? appearance.trackColor : gradientBackground ?? solidColor }"
                  />
                </TimelineRecipeToolButton>
              </PopoverTrigger>
              <TimelineRecipePopover :side-flip="true" :aria-label="colorToolTitle" class="w-72 [&_.timeline-settings-row]:grid-cols-[minmax(0,1fr)_auto] [&_.timeline-settings-row]:items-center">
                <template v-if="part === 'track'">
                  <TimelineSettingsRow :label="$t('timelineEditor.scrollbars.showTrack')" :preset-path="`${appearancePath}.trackVisible`">
                    <Switch :aria-label="$t('timelineEditor.scrollbars.showTrack')" :checked="appearance.trackVisible" @update:checked="setAppearance({ trackVisible: $event })" />
                  </TimelineSettingsRow>
                  <TimelineSettingsRow
                    :label="colorToolTitle" :preset-path="`${appearancePath}.trackColor`"
                  >
                    <TimelineColorField class="w-28" :model-value="appearance.trackColor" :label="colorToolTitle" @change="setAppearance({ trackColor: $event })" />
                  </TimelineSettingsRow>
                </template>
                <template v-else>
                  <TimelineSettingsRow
                    :label="colorToolTitle" :preset-owner="fillModeOwner"
                  >
                    <TimelineSegmented :label="colorToolTitle" :options="fillOptions" :model-value="gradient ? 'gradient' : 'solid'" @update:model-value="setFillMode" />
                  </TimelineSettingsRow>
                  <template v-if="gradient">
                    <TimelineSettingsRow v-for="color in gradientColors" :key="color.key" :label="color.label" :preset-path="`${fillPath}.${color.key}`">
                      <TimelineColorField class="w-28" :model-value="gradient[color.key]" :label="color.label" @change="setGradient({ [color.key]: $event })" />
                    </TimelineSettingsRow>
                    <TimelineSettingsRow :label="$t('timelineEditor.recipes.angle')" :preset-path="`${fillPath}.angle`">
                      <TimelineNumberField class="w-24" unit="°" :model-value="gradient.angle" :label="$t('timelineEditor.recipes.angle')" @commit="setGradient({ angle: $event ?? 0 })" />
                    </TimelineSettingsRow>
                  </template>
                  <TimelineSettingsRow v-else :label="$t('timelineEditor.scrollbars.thumbColor')" :preset-path="fillPath">
                    <TimelineColorField class="w-28" :model-value="solidColor" :label="$t('timelineEditor.scrollbars.thumbColor')" @change="setAppearance({ thumbFill: $event })" />
                  </TimelineSettingsRow>
                </template>
              </TimelineRecipePopover>
            </PopoverRoot>
            <PopoverRoot>
              <PopoverTrigger as-child>
                <TimelineRecipeToolButton :label="$t('timelineEditor.scrollbars.dimensions')" :class="toolClass">
                  <Scaling class="size-4" aria-hidden="true" />
                </TimelineRecipeToolButton>
              </PopoverTrigger>
              <TimelineRecipePopover :side-flip="true" :aria-label="$t('timelineEditor.scrollbars.dimensions')" class="w-60 [&_.timeline-settings-row]:grid-cols-[minmax(0,1fr)_auto] [&_.timeline-settings-row]:items-center">
                <TimelineSettingsRow
                  v-for="field in measurements" :key="field.key" :label="field.label" :preset-path="`${appearancePath}.${field.key}`"
                >
                  <TimelineNumberField
                    class="w-20" unit="px" :min="field.min" :max="field.max" :label="field.label"
                    :model-value="field.key === 'radius' ? radius : appearance.thickness"
                    @commit="setAppearance({ [field.key]: $event === null ? undefined : bounded($event, field.min, field.max) })"
                  />
                </TimelineSettingsRow>
              </TimelineRecipePopover>
            </PopoverRoot>
            <PopoverRoot :key="opacityKey">
              <PopoverTrigger as-child>
                <TimelineRecipeToolButton :label="$t('timelineEditor.scrollbars.opacity')" :class="toolClass">
                  <Droplet class="size-4" aria-hidden="true" />
                </TimelineRecipeToolButton>
              </PopoverTrigger>
              <TimelineRecipePopover :side-flip="true" :aria-label="$t('timelineEditor.scrollbars.opacity')" class="w-60 [&_.timeline-settings-row]:grid-cols-[minmax(0,1fr)_auto] [&_.timeline-settings-row]:items-center">
                <TimelineSettingsRow
                  :label="$t('timelineEditor.scrollbars.opacity')" :preset-path="`${appearancePath}.${opacityKey}`"
                >
                  <TimelineNumberField
                    class="w-20" unit="%" :min="0" :max="100" :label="$t('timelineEditor.scrollbars.opacity')"
                    :model-value="Math.round(appearance[opacityKey] * 100)"
                    @commit="setAppearance({ [opacityKey]: $event === null ? undefined : bounded($event, 0, 100) / 100 })"
                  />
                </TimelineSettingsRow>
              </TimelineRecipePopover>
            </PopoverRoot>
          </template>
          <TimelineRecipeToolButton
            :label="barEnabled ? $t('timelineEditor.scrollbars.hideBar') : $t('timelineEditor.scrollbars.enableBar')"
            :class="toolClass" :disabled="Boolean(barOwner)" @click="toggleBar"
          >
            <component :is="barEnabled ? Eye : EyeOff" class="size-4" aria-hidden="true" />
          </TimelineRecipeToolButton>
        </template>
        <PopoverRoot v-model:open="idlePreview">
          <PopoverTrigger as-child>
            <TimelineRecipeToolButton :label="$t('timelineEditor.scrollbars.idleBehavior')" :class="toolClass" class="ml-auto">
              <ClockFading class="size-4" aria-hidden="true" />
            </TimelineRecipeToolButton>
          </PopoverTrigger>
          <TimelineRecipePopover :side-flip="true" :aria-label="$t('timelineEditor.scrollbars.idleBehavior')" align="end" class="w-64">
            <TimelineSettingsRow
              :for="idleInputId" :label="$t('timelineEditor.scrollbars.idleBehavior')" :preset-path="`${appearancePath}.idleOpacity`" stacked
            >
              <div class="grid min-w-0 flex-1 gap-1">
                <input
                  :id="idleInputId" type="range" min="0" max="100" step="1" dir="ltr"
                  class="w-full cursor-pointer accent-primary"
                  :value="Math.round((1 - idleOpacity) * 100)"
                  :aria-valuetext="$t('timelineEditor.scrollbars.idleVisibility', { percent: Math.round(idleOpacity * 100) })"
                  @input="updateIdleOpacity($event, false)" @change="updateIdleOpacity($event, true)"
                >
                <div class="flex justify-between gap-2 text-xs text-muted-foreground" aria-hidden="true">
                  <span>{{ $t('timelineEditor.scrollbars.fullyVisible') }}</span>
                  <span>{{ $t('timelineEditor.scrollbars.fullyHidden') }}</span>
                </div>
              </div>
            </TimelineSettingsRow>
            <TimelineSettingsRow
              v-if="idleOpacity > 0 && idleOpacity < 1" :label="$t('timelineEditor.scrollbars.fadeDuration')"
              :preset-path="`${appearancePath}.idleTransitionMs`" class="grid-cols-[minmax(0,1fr)_auto] items-center border-t"
            >
              <TimelineNumberField
                class="w-20" unit="ms" :min="0" :model-value="appearance.idleTransitionMs" :label="$t('timelineEditor.scrollbars.fadeDuration')"
                @commit="setAppearance({ idleTransitionMs: $event === null ? undefined : Math.max(0, $event) })"
              />
            </TimelineSettingsRow>
          </TimelineRecipePopover>
        </PopoverRoot>
      </div>

      <div class="scrollbar-preview isolate grid min-w-0 overflow-hidden rounded-md border bg-background" :style="{ '--bar-slot': `${Math.max(24, thickness + 6)}px` }">
        <div class="col-start-1 row-start-1 flex items-center border-r border-b bg-muted/40 px-3 text-xs font-medium text-muted-foreground" aria-hidden="true">
          {{ $t('timelineEditor.scrollbars.groups') }}
        </div>
        <div class="col-start-2 col-end-4 row-start-1 grid grid-cols-5 items-center border-b bg-muted/40 pr-(--bar-slot) text-center text-[10px] tabular-nums text-muted-foreground" aria-hidden="true">
          <span v-for="hour in ['08:00', '09:00', '10:00', '11:00', '12:00']" :key="hour">{{ hour }}</span>
        </div>
        <div class="col-start-1 row-start-2 grid grid-rows-3 border-r bg-muted/20 text-xs text-muted-foreground" aria-hidden="true">
          <div v-for="group in 3" :key="group" class="flex min-w-0 items-center truncate border-b px-3 last:border-b-0">
            {{ $t('timelineEditor.scrollbars.group', { index: group }) }}
          </div>
        </div>
        <div class="relative col-start-2 col-end-4 row-start-2 grid grid-rows-3 pr-(--bar-slot)" aria-hidden="true">
          <div class="pointer-events-none absolute inset-0 right-(--bar-slot) grid grid-cols-5">
            <span v-for="tick in 5" :key="tick" class="border-r border-border/65 last:border-r-0" />
          </div>
          <div v-for="(row, index) in previewTasks" :key="index" class="relative flex items-center border-b last:border-b-0">
            <span
              v-for="task in row" :key="task.start" class="absolute h-3.5 rounded-sm bg-primary/20"
              :style="{ left: `${task.start}%`, width: `${task.width}%` }"
            />
          </div>
        </div>
        <div class="col-start-1 col-end-4 row-start-3 border-t bg-muted/20" aria-hidden="true" />
        <div
          v-for="axis in bars" :key="axis.value" class="relative z-10"
          :class="axis.value === 'horizontal' ? 'col-start-2 row-start-3 mx-1' : 'col-start-3 row-start-2 my-1'"
        >
          <button
            type="button" :class="previewButtonClass" :aria-label="previewLabel(axis.value, 'track')"
            :aria-pressed="selected(axis.value, 'track')" :disabled="idlePreview" @click="selectPart(axis.value, 'track')"
          >
            <span
              class="pointer-events-none transition-opacity ease-linear motion-reduce:transition-none"
              :style="{ ...barShape(axis.value), backgroundColor: appearance.trackColor, opacity: isBarEnabled(axis) ? previewOpacity.track : 0 }"
            />
            <span
              v-if="selected(axis.value, 'track')" class="pointer-events-none absolute border border-primary/80"
              :style="barShape(axis.value)"
            />
          </button>
          <div
            v-if="isBarEnabled(axis)" class="pointer-events-none absolute"
            :class="axis.value === 'horizontal' ? 'inset-x-1/4 inset-y-0' : 'inset-x-0 inset-y-1/4'"
          >
            <button
              type="button" :class="previewButtonClass" class="pointer-events-auto" :aria-label="previewLabel(axis.value, 'thumb')"
              :aria-pressed="selected(axis.value, 'thumb')" :disabled="idlePreview" @click="selectPart(axis.value, 'thumb')"
            >
              <span
                class="pointer-events-none transition-opacity ease-linear motion-reduce:transition-none"
                :style="{ ...barShape(axis.value), background: gradientBackground ?? solidColor, opacity: previewOpacity.thumb }"
              />
              <span
                v-if="selected(axis.value, 'thumb')" class="pointer-events-none absolute border border-primary"
                :style="barShape(axis.value)"
              />
            </button>
            <button
              v-for="edge in edgeKeys" v-show="edgeEnabled(axis.value, edge) || (!idlePreview && bar === axis.value)" :key="edge"
              type="button"
              class="pointer-events-auto absolute grid size-5 place-items-center rounded outline-none enabled:hover:bg-primary/10 focus-visible:ring-2 focus-visible:ring-primary aria-pressed:bg-primary/15 aria-pressed:ring-1 aria-pressed:ring-primary disabled:pointer-events-none"
              :class="axis.value === 'horizontal'
                ? ['top-1/2 -translate-y-1/2', edge === 'start' ? 'left-0' : 'right-0']
                : ['left-1/2 -translate-x-1/2', edge === 'start' ? 'top-0' : 'bottom-0']"
              :aria-label="previewLabel(axis.value, edge)" :aria-pressed="selected(axis.value, edge)"
              :disabled="idlePreview || (!edgeEnabled(axis.value, edge) && Boolean(edgeOwner(axis.value, edge)))"
              @click="selectPart(axis.value, edge)"
            >
              <span
                v-if="edgeEnabled(axis.value, edge)" class="pointer-events-none transition-opacity ease-linear motion-reduce:transition-none"
                :style="{ ...gripShape(axis.value, edge), opacity: previewOpacity.thumb * (sharedIdleAppearance ? 1 : 0.8) }"
              />
              <span v-else class="grid size-4 place-items-center rounded border border-dashed border-primary/60 bg-background text-primary">
                <Plus class="size-3" aria-hidden="true" />
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  </TooltipProvider>
</template>

<style scoped>
.scrollbar-preview {
  grid-template-columns: minmax(4.5rem, 20%) minmax(0, 1fr) var(--bar-slot);
  grid-template-rows: 1.75rem 9rem var(--bar-slot);
}
</style>
