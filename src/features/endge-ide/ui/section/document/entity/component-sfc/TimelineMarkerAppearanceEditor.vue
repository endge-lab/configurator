<script setup lang="ts">
import type { SFCExpressionEvaluationContext, TimelineMarkerAppearance, TimelineMarkerLabelAppearance, TimelineMarkerLabelPreset, TimelineMarkerVisual, TimelineMarkerVisualField, TimelineRecipeBorder } from '@endge/core'
import type { TimelineVisualFields } from './timeline-visual-field'
import { compileComponentSFCExpression, Endge, evaluateComponentSFCExpression, evaluateTimelineRecipeExpression, isTimelineMarkerExpression, resolveTimelineMarkerVisual } from '@endge/core'
import { resolveTimelineMarkerLabelMetrics } from '@endge/ui-vue'
import { Circle, Diamond, EyeOff, Move, Scaling, Square, Tag, Triangle, Type, X } from 'lucide-vue-next'
import { PopoverRoot, PopoverTrigger } from 'reka-ui'
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { TooltipProvider } from '@/components/ui/tooltip'
import { colorInputValue, timelineRecipeFillStyle } from './timeline-recipe-appearance'
import TimelineBindingInput from './TimelineBindingInput.vue'
import TimelineColorField from './TimelineColorField.vue'
import TimelineNumberField from './TimelineNumberField.vue'
import TimelineRecipeFillControls from './TimelineRecipeFillControls.vue'
import TimelineRecipePopover from './TimelineRecipePopover.vue'
import TimelineRecipeToolButton from './TimelineRecipeToolButton.vue'
import TimelineSegmented from './TimelineSegmented.vue'

type LabelPart = 'startLabel' | 'endLabel'
type Part = 'startStroke' | 'endStroke' | 'startLabel' | 'endLabel' | 'fill'
const props = defineProps<{
  value: TimelineMarkerAppearance
  range?: boolean
  personal?: boolean
  openStart?: boolean
  openEnd?: boolean
  bindings?: Readonly<Record<string, unknown>>
  context?: SFCExpressionEvaluationContext
}>()
const emit = defineEmits<{ change: [patch: Partial<TimelineMarkerAppearance>] }>()
const { t } = useI18n()
function evaluate(source: string): unknown {
  const bindings = props.bindings ?? {}
  const context = props.context
  const compiled = compileComponentSFCExpression(source, { props: Object.keys(context?.props ?? {}), locals: Object.keys(bindings).filter(key => key !== 'props') }).value
  return compiled.kind === 'literal'
    ? compiled.value
    : evaluateComponentSFCExpression(compiled.expression, {
        host: context?.host ?? null,
        dataScope: context?.dataScope ?? null,
        props: context?.props ?? {},
        context: context?.context ?? Endge.context.runtimeSnapshot(),
        locals: { ...context?.locals, ...bindings },
        translate: context?.translate,
      })
}

const rendered = computed(() => resolveTimelineMarkerVisual(props.value, evaluate))
const visualField: TimelineVisualFields<TimelineMarkerVisualField> = key => ({
  source: props.value.visual?.expressions?.[key],
  bindings: props.bindings ?? {},
  scope: 'timeline-marker',
  evaluate,
  update(source) {
    const expressions = { ...props.value.visual?.expressions }
    if (source) {
      expressions[key] = source
    }
    else { delete expressions[key] }
    patchVisual({ expressions: Object.keys(expressions).length ? expressions : undefined })
  },
})
const part = ref<Part>('startStroke')
const shapeMenuOpen = ref(false)
const toolbarButton = 'grid size-7 shrink-0 place-items-center rounded text-muted-foreground outline-none hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring aria-expanded:bg-primary/10 aria-expanded:text-primary'
const baseColor = computed(() => props.value.color ?? '#ef4444')
const shownEdges = computed(() => [
  ...(!props.openStart ? ['start'] as const : []),
  ...(props.range && !props.openEnd ? ['end'] as const : []),
])
const parts = computed<Part[]>(() => [
  ...shownEdges.value.flatMap(edge => [`${edge}Stroke`, `${edge}Label`] as const),
  ...(props.range ? ['fill'] as const : []),
])
watch(parts, (available) => {
  if (!available.includes(part.value)) {
    part.value = available[0] ?? 'fill'
  }
}, { immediate: true })
watch(part, () => shapeMenuOpen.value = false)
const activeStroke = computed(() => part.value === 'startStroke' || part.value === 'endStroke' ? part.value : undefined)
const activeLabel = computed(() => part.value === 'startLabel' || part.value === 'endLabel' ? part.value : undefined)
const presets = { hidden: EyeOff, text: Type, badge: Tag, dot: Circle, diamond: Diamond, square: Square, triangle: Triangle }
const presetOptions = computed(() => [
  { value: 'hidden', label: t('timelineEditor.markers.hidden') },
  { value: 'text', label: t('timelineEditor.markers.text') },
  { value: 'badge', label: t('timelineEditor.markers.badge') },
  { value: 'dot', label: t('timelineEditor.markers.dot') },
  { value: 'diamond', label: t('timelineEditor.markers.diamond') },
  { value: 'square', label: t('timelineEditor.markers.square') },
  { value: 'triangle', label: t('timelineEditor.markers.triangle') },
] as const)
const styleOptions = computed(() => [
  { value: 'solid', label: t('timelineEditor.markers.solid') },
  { value: 'dashed', label: t('timelineEditor.markers.dashed') },
] as const)
const edges = computed(() => shownEdges.value.map((edge) => {
  const key = `${edge}Label` as const
  const style = rendered.value?.[key] ?? label(key)
  const value = style.text ?? props.value.label
  const resolvedText = isTimelineMarkerExpression(value) ? evaluateTimelineRecipeExpression(value.expression, evaluate) : value
  const text = (typeof resolvedText === 'string' && resolvedText) || (edge === 'end' ? '14:00' : '12:00')
  const metrics = resolveTimelineMarkerLabelMetrics({ ...style, text: undefined }, text)
  const x = edge === 'end' ? '74%' : props.range ? '26%' : '50%'
  return {
    key,
    strokeKey: `${edge}Stroke` as const,
    text,
    style,
    metrics,
    x,
    labelTitle: edge === 'start' ? t('timelineEditor.markers.part.startLabel') : t('timelineEditor.markers.part.endLabel'),
    strokeTitle: edge === 'start' ? t('timelineEditor.markers.part.startStroke') : t('timelineEditor.markers.part.endStroke'),
  }
}))
const selectedLabel = computed(() => edges.value.find(edge => edge.key === activeLabel.value))
const sizeLabel = computed(() => {
  const preset = selectedLabel.value?.style.preset
  if (preset === 'dot') {
    return t('timelineEditor.markers.diameter')
  }
  if (preset === 'text' || preset === 'badge') {
    return t('timelineEditor.markers.fontSize')
  }
  return t('timelineEditor.markers.size')
})
const axes = [
  { key: 'offsetX', name: 'X' },
  { key: 'offsetY', name: 'Y' },
] as const
const shapeClips = {
  diamond: 'polygon(50% 0, 100% 50%, 50% 100%, 0 50%)',
  triangle: 'polygon(50% 0, 100% 100%, 0 100%)',
}

function stroke(key: 'startStroke' | 'endStroke'): TimelineRecipeBorder {
  return props.value.visual?.[key] ?? { color: baseColor.value, width: props.value.lineWidth ?? 2, style: props.value.lineStyle ?? 'solid' }
}
function renderedStroke(key: 'startStroke' | 'endStroke') {
  return rendered.value?.[key] ?? stroke(key)
}
function label(key: LabelPart): TimelineMarkerLabelAppearance {
  return props.value.visual?.[key] ?? { preset: 'text', color: baseColor.value }
}
function patchVisual(patch: Partial<TimelineMarkerVisual>) {
  emit('change', { visual: { ...props.value.visual, ...patch } })
}
function patchStroke(key: 'startStroke' | 'endStroke', patch: Partial<TimelineRecipeBorder>) {
  patchVisual({ [key]: { ...stroke(key), ...patch } })
}
function patchLabel(key: LabelPart, patch: Partial<TimelineMarkerLabelAppearance>) {
  patchVisual({ [key]: { ...label(key), ...patch } })
}
function labelText(key: LabelPart) {
  const value = label(key).text ?? props.value.label
  return isTimelineMarkerExpression(value) ? value.expression : value ?? ''
}
function choosePreset(key: LabelPart, preset: TimelineMarkerLabelPreset) {
  patchLabel(key, { preset })
  shapeMenuOpen.value = false
}
</script>

<template>
  <div class="grid min-w-0 gap-2 rounded-lg border bg-muted/30 p-2">
    <TooltipProvider disable-hoverable-content>
      <div class="flex min-h-9 min-w-0 flex-wrap items-center gap-1.5 rounded-md border bg-background p-1">
        <template v-if="activeStroke">
          <TimelineColorField
            compact :binding="visualField(`${activeStroke}.color`)" :model-value="colorInputValue(stroke(activeStroke).color, baseColor)" :label="$t('timelineEditor.markers.color')"
            @change="patchStroke(activeStroke, { color: $event })"
          />
          <TimelineNumberField
            class="w-20 @md/settings:w-20" unit="px" min="1" max="12" step="1" :label="$t('timelineEditor.markers.width')"
            :binding="visualField(`${activeStroke}.width`)" :model-value="stroke(activeStroke).width" @commit="$event && patchStroke(activeStroke, { width: $event })"
          />
          <TimelineSegmented
            :model-value="stroke(activeStroke).style" :options="styleOptions" :label="$t('timelineEditor.markers.style')"
            @update:model-value="patchStroke(activeStroke, { style: $event })"
          />
        </template>
        <template v-else-if="selectedLabel">
          <PopoverRoot v-model:open="shapeMenuOpen">
            <PopoverTrigger as-child>
              <TimelineRecipeToolButton :label="$t('timelineEditor.markers.labelPreset')" :class="toolbarButton">
                <component :is="presets[selectedLabel.style.preset]" class="size-4" aria-hidden="true" />
              </TimelineRecipeToolButton>
            </PopoverTrigger>
            <TimelineRecipePopover side="bottom" align="start" :aria-label="$t('timelineEditor.markers.labelPreset')" class="gap-0.5 p-1">
              <button
                v-for="{ value: preset, label: title } in presetOptions" :key="preset" type="button"
                class="grid size-8 place-items-center rounded-md outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring aria-pressed:bg-primary/10 aria-pressed:text-primary"
                :aria-label="title" :aria-pressed="preset === selectedLabel.style.preset" :data-tooltip="title"
                @click="choosePreset(selectedLabel.key, preset)"
              >
                <component :is="presets[preset]" class="size-4" aria-hidden="true" />
              </button>
            </TimelineRecipePopover>
          </PopoverRoot>
          <template v-if="selectedLabel.style.preset !== 'hidden'">
            <TimelineColorField
              compact :binding="visualField(`${selectedLabel.key}.color`)" :model-value="colorInputValue(label(selectedLabel.key).color ?? baseColor, baseColor)" :label="$t('timelineEditor.markers.color')"
              @change="patchLabel(selectedLabel.key, { color: $event })"
            />
            <TimelineColorField
              v-if="selectedLabel.style.preset === 'badge'" compact :binding="visualField(`${selectedLabel.key}.background`)" :model-value="colorInputValue(label(selectedLabel.key).background ?? '#e2e8f0')"
              :label="$t('timelineEditor.recipes.fillColor')" @change="patchLabel(selectedLabel.key, { background: $event })"
            />
            <span class="mx-0.5 h-5 w-px bg-border" aria-hidden="true" />
            <PopoverRoot :key="`${selectedLabel.key}-position`">
              <PopoverTrigger as-child>
                <TimelineRecipeToolButton :label="$t('timelineEditor.markers.position')" :class="toolbarButton">
                  <Move class="size-4" aria-hidden="true" />
                </TimelineRecipeToolButton>
              </PopoverTrigger>
              <TimelineRecipePopover :aria-label="$t('timelineEditor.markers.position')">
                <span class="text-xs font-semibold">{{ $t('timelineEditor.markers.position') }}</span>
                <div class="flex gap-2">
                  <label v-for="axis in axes" :key="axis.key" class="flex items-center gap-1.5 text-xs text-muted-foreground">
                    {{ axis.name }}
                    <TimelineNumberField
                      :label="axis.name" :binding="visualField(`${selectedLabel.key}.${axis.key}`)"
                      :model-value="resolveTimelineMarkerLabelMetrics({ ...label(selectedLabel.key), text: undefined }, '')[axis.key]" unit="px" class="w-24 @md/settings:w-24"
                      @commit="patchLabel(selectedLabel.key, { [axis.key]: $event ?? 0, ...(axis.key === 'offsetX' ? { position: undefined } : {}) })"
                    />
                  </label>
                </div>
              </TimelineRecipePopover>
            </PopoverRoot>
            <PopoverRoot :key="`${selectedLabel.key}-size`">
              <PopoverTrigger as-child>
                <TimelineRecipeToolButton :label="$t('timelineEditor.markers.size')" :class="toolbarButton">
                  <Scaling class="size-4" aria-hidden="true" />
                </TimelineRecipeToolButton>
              </PopoverTrigger>
              <TimelineRecipePopover :aria-label="$t('timelineEditor.markers.size')">
                <span class="text-xs font-semibold">{{ $t('timelineEditor.markers.size') }}</span>
                <label class="flex items-center justify-between gap-3 text-xs text-muted-foreground">
                  {{ sizeLabel }}
                  <TimelineNumberField
                    :label="sizeLabel" :binding="visualField(`${selectedLabel.key}.size`)"
                    :model-value="resolveTimelineMarkerLabelMetrics({ ...label(selectedLabel.key), text: undefined }, '').size" unit="px" min="1" class="w-24 @md/settings:w-24"
                    @commit="patchLabel(selectedLabel.key, { size: $event === null ? undefined : Math.max(1, $event) })"
                  />
                </label>
              </TimelineRecipePopover>
            </PopoverRoot>
          </template>
        </template>
        <TimelineRecipeFillControls
          v-else :fields="visualField" :rendered-fill="rendered?.fill" :fill="value.visual?.fill ?? baseColor" :opacity="value.visual?.opacity ?? 0.12" show-opacity allow-texture-opacity
          @fill="patchVisual({ fill: $event })" @opacity="patchVisual({ opacity: $event })"
        />
        <TimelineRecipeToolButton
          v-if="personal" :label="$t('timelineEditor.markers.closable')"
          :class="toolbarButton" class="ml-auto aria-pressed:bg-primary/10 aria-pressed:text-primary"
          :aria-pressed="value.closable !== false" @click="emit('change', { closable: value.closable === false })"
        >
          <X class="size-4" aria-hidden="true" />
        </TimelineRecipeToolButton>
      </div>
      <TimelineBindingInput
        v-if="selectedLabel && (selectedLabel.style.preset === 'text' || selectedLabel.style.preset === 'badge')"
        scope="timeline-marker" :bindings="bindings ?? {}" :label="$t('timelineEditor.markers.label')" :value="labelText(selectedLabel.key)"
        :binding="isTimelineMarkerExpression(selectedLabel.style.text ?? value.label)" expression-example="'Сейчас: ' + $timeline.time.now"
        @change="(text, expression) => patchLabel(selectedLabel!.key, { text: expression ? { expression: text } : text })"
      />
      <div class="relative h-32 overflow-hidden rounded-md border bg-background">
        <div class="pointer-events-none absolute inset-x-0 top-12 bottom-0 border-t bg-[linear-gradient(to_right,hsl(var(--border)/0.65)_1px,transparent_1px)] bg-[size:12.5%_100%]" />
        <button
          v-if="range" type="button" class="absolute top-12 bottom-0 outline-none hover:bg-primary/5 focus-visible:ring-2 focus-visible:ring-primary"
          :class="{ 'ring-2 ring-inset ring-primary': part === 'fill' }"
          :style="{ left: openStart ? '0' : '26%', right: openEnd ? '0' : '26%' }"
          :aria-label="$t('timelineEditor.markers.part.fill')" :aria-pressed="part === 'fill'" @click="part = 'fill'"
        >
          <span class="absolute inset-0" :style="{ ...timelineRecipeFillStyle(rendered?.fill ?? baseColor), opacity: rendered?.opacity ?? 0.12 }" />
        </button>
        <template v-for="edge in edges" :key="edge.key">
          <button
            type="button" class="absolute top-12 bottom-0 w-6 -translate-x-1/2 rounded-sm outline-none hover:bg-primary/10 focus-visible:ring-2 focus-visible:ring-primary"
            :style="{ left: edge.x }" :class="{ 'bg-primary/10': part === edge.strokeKey }"
            :aria-label="edge.strokeTitle" :aria-pressed="part === edge.strokeKey" @click="part = edge.strokeKey"
          >
            <span class="absolute inset-y-0 left-1/2 -translate-x-1/2" :style="{ borderLeft: `${renderedStroke(edge.strokeKey).width}px ${renderedStroke(edge.strokeKey).style} ${renderedStroke(edge.strokeKey).color}` }" />
          </button>
        </template>
        <button
          v-for="edge in edges" :key="edge.key" type="button"
          class="absolute grid min-h-6 min-w-6 -translate-x-1/2 -translate-y-1/2 place-items-center rounded outline-none hover:ring-1 hover:ring-primary focus-visible:ring-2 focus-visible:ring-primary aria-pressed:z-10 aria-pressed:ring-1 aria-pressed:ring-primary"
          :style="{
            left: `clamp(12px, calc(${edge.x} + ${edge.metrics.offsetX}px), calc(100% - 12px))`,
            top: `clamp(12px, ${24 + edge.metrics.offsetY}px, calc(100% - 12px))`,
            maxWidth: '48%',
            color: edge.style.color ?? baseColor,
          }"
          :aria-label="edge.labelTitle" :aria-pressed="part === edge.key" @click="part = edge.key"
        >
          <EyeOff v-if="edge.style.preset === 'hidden'" class="size-3.5 text-muted-foreground/60" aria-hidden="true" />
          <span
            v-else-if="edge.style.preset === 'text' || edge.style.preset === 'badge'"
            class="grid max-w-full place-items-center truncate rounded px-1 text-center font-bold"
            :style="{
              width: `${edge.metrics.width}px`,
              height: `${edge.metrics.height}px`,
              fontSize: `${edge.metrics.size}px`,
              background: edge.style.preset === 'badge' ? edge.style.background ?? '#e2e8f0' : undefined,
            }"
          ><span class="block max-w-full truncate">{{ edge.text }}</span></span>
          <span
            v-else aria-hidden="true" class="block shrink-0 bg-current" :class="{ 'rounded-full': edge.style.preset === 'dot' }"
            :style="{
              width: `${edge.metrics.size}px`,
              height: `${edge.metrics.size}px`,
              clipPath: edge.style.preset === 'diamond' || edge.style.preset === 'triangle' ? shapeClips[edge.style.preset] : undefined,
            }"
          />
        </button>
      </div>
    </TooltipProvider>
  </div>
</template>
