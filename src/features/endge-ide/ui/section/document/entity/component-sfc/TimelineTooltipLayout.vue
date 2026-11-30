<script setup lang="ts">
import type { ResolvedTimelineRecipeStyle, TimelineRecipeLayout, TimelineRecipeNode, TimelineTooltipDefinition, TimelineTooltipLayoutContent } from '@endge/core'
import type { TimelineVisualField } from './timeline-visual-field'
import { resolveTimelineTooltipAppearance } from '@endge/core'
import { measureTimelineTooltipRecipe, timelineTooltipInset } from '@endge/ui-vue'
import { Palette } from 'lucide-vue-next'
import { PopoverRoot, PopoverTrigger } from 'reka-ui'
import { computed, ref } from 'vue'
import { Button } from '@/components/ui/button'
import { timelineRecipeFillStyle } from './timeline-recipe-appearance'
import TimelineNumberField from './TimelineNumberField.vue'
import TimelineRecipeLayoutEditor from './TimelineRecipeLayoutEditor.vue'
import TimelineRecipePopover from './TimelineRecipePopover.vue'
import TimelineRecipeToolButton from './TimelineRecipeToolButton.vue'
import TimelineTooltipAppearanceFields from './TimelineTooltipAppearanceFields.vue'

const props = defineProps<{
  definition: TimelineTooltipDefinition
  content: TimelineTooltipLayoutContent
  task: object
  bindings: Readonly<Record<string, unknown>>
  evaluate: (source: string) => unknown
  commit: (content: TimelineTooltipLayoutContent) => boolean
  settings: (patch: Partial<TimelineTooltipDefinition>) => boolean
}>()

const editorContent = computed(() => props.content)
const previewDatum = computed(() => ({ startTime: 0, endTime: 1, ...props.task }))
const rendered = computed(() => resolveTimelineTooltipAppearance(props.definition, props.evaluate))
const padding = computed(() => timelineTooltipInset(rendered.value.padding, rendered.value.width))
const contentWidth = computed(() => Math.max(1, rendered.value.width - 2 * padding.value))
const backdrop = computed(() => ({
  ...timelineRecipeFillStyle(rendered.value.background),
  borderRadius: `${rendered.value.radius}px`,
  opacity: rendered.value.opacity,
}))
const measured = computed(() => measureTimelineTooltipRecipe(editorContent.value, contentWidth.value, props.evaluate, props.task))
const stageHeight = computed(() => Math.max(24, measured.value.height))
const hasFreeElements = computed(() => usesFreePlacement(editorContent.value.recipe))
const layoutHeight = computed(() => editorContent.value.height ?? editorContent.value.freePlacementHeight)
const error = ref('')
const heightField = computed<TimelineVisualField>(() => ({
  source: props.content.heightExpression,
  bindings: props.bindings,
  scope: 'timeline-tooltip',
  evaluate: props.evaluate,
  update: source => props.commit({ ...props.content, heightExpression: source }),
}))

function measureLayout(recipe: TimelineRecipeLayout, styles?: Readonly<Record<string, ResolvedTimelineRecipeStyle>>) {
  if (!styles && recipe === editorContent.value.recipe) {
    return measured.value
  }
  const snapshot = { ...editorContent.value, recipe }
  return measureTimelineTooltipRecipe(snapshot, contentWidth.value, props.evaluate, props.task, 4096, styles)
}

function collectSplits(node: TimelineRecipeNode, result: Map<string, TimelineRecipeNode>) {
  result.set(node.id, node)
  if (node.type === 'split') {
    collectSplits(node.first, result)
    collectSplits(node.second, result)
  }
}

function fixedLayout(next: TimelineRecipeNode, previous: ReadonlyMap<string, TimelineRecipeNode>): TimelineRecipeNode {
  if (next.type !== 'split') {
    return next
  }
  const old = previous.get(next.id)
  const divider = measured.value.geometry.dividers[next.id]
  const retain = next.axis === 'y' && old?.type === 'split' && divider && JSON.stringify(old.at) === JSON.stringify(next.at)
  return {
    ...next,
    at: retain ? { mode: 'px', edge: 'start', offset: divider.position - divider.bounds.y } : next.at,
    first: fixedLayout(next.first, previous),
    second: fixedLayout(next.second, previous),
  }
}

function usesFreePlacement(recipe: TimelineRecipeLayout): boolean {
  return recipe.elements?.some(element => element.position.mode !== 'flow') ?? false
}

function changesVerticalSplit(next: ReadonlyMap<string, TimelineRecipeNode>, previous: ReadonlyMap<string, TimelineRecipeNode>): boolean {
  return [...next.values()].some((node) => {
    const old = previous.get(node.id)
    return node.type === 'split' && node.axis === 'y'
      && (old?.type !== 'split' || JSON.stringify(old.at) !== JSON.stringify(node.at))
  })
}

function commitLayout(recipe: TimelineRecipeLayout): boolean {
  const current = editorContent.value
  const previous = new Map<string, TimelineRecipeNode>()
  const next = new Map<string, TimelineRecipeNode>()
  collectSplits(current.recipe.layout, previous)
  collectSplits(recipe.layout, next)
  const placementHeight = layoutHeight.value ?? Math.max(96, stageHeight.value)
  const height = current.height ?? (changesVerticalSplit(next, previous) ? placementHeight : undefined)
  const freePlacementHeight = height === undefined && usesFreePlacement(recipe) ? placementHeight : undefined
  if (layoutHeight.value === undefined && (height !== undefined || freePlacementHeight !== undefined)) {
    recipe = { ...recipe, layout: fixedLayout(recipe.layout, previous) }
  }
  const frames = current.frames && Object.fromEntries(Object.entries(current.frames).filter(([id, frame]) =>
    next.has(id) && (next.get(id)?.type === 'split' || frame.fill === undefined)))
  return props.commit({ ...current, recipe, frames, height, freePlacementHeight })
}

function setHeight(height: number | null) {
  const current = editorContent.value
  if (height === null && hasFreeElements.value) {
    return
  }
  let recipe = current.recipe
  if (height !== null && layoutHeight.value === undefined) {
    const previous = new Map<string, TimelineRecipeNode>()
    collectSplits(recipe.layout, previous)
    recipe = { ...recipe, layout: fixedLayout(recipe.layout, previous) }
  }
  const content: TimelineTooltipLayoutContent = {
    ...current,
    recipe,
    height: height === null ? undefined : Math.max(1, Math.min(4096, height)),
    freePlacementHeight: undefined,
  }
  props.commit(content)
}
</script>

<template>
  <TimelineRecipeLayoutEditor
    :layout="content.recipe" :bindings="bindings" :instants="[]" :task="previewDatum"
    :height="stageHeight" :width="contentWidth" :evaluate="evaluate" :commit="commitLayout" :measure="measureLayout"
    :backdrop="backdrop" :padding="padding" :frames="content.frames"
    @error="error = $event"
  >
    <template #backdrop-tools>
      <PopoverRoot>
        <PopoverTrigger as-child>
          <TimelineRecipeToolButton
            :label="$t('timelineEditor.tooltips.appearance')"
            class="text-muted-foreground aria-expanded:bg-primary/10 aria-expanded:text-primary"
          >
            <Palette class="size-4" aria-hidden="true" />
          </TimelineRecipeToolButton>
        </PopoverTrigger>
        <TimelineRecipePopover :aria-label="$t('timelineEditor.tooltips.appearance')" class="w-72">
          <h4 class="text-xs font-semibold">
            {{ $t('timelineEditor.tooltips.appearance') }}
          </h4>
          <p v-if="definition.variants?.length" class="text-xs text-muted-foreground">
            {{ $t('timelineEditor.tooltips.sharedAppearance') }}
          </p>
          <TimelineTooltipAppearanceFields :definition="definition" :bindings="bindings" :evaluate="evaluate" :commit="settings">
            <label class="grid min-w-0 gap-1 text-xs text-muted-foreground">
              {{ $t('timelineEditor.tooltips.layoutHeight') }}
              <TimelineNumberField
                :label="$t('timelineEditor.tooltips.layoutHeight')" :model-value="layoutHeight" :binding="heightField"
                :placeholder="$t('timelineEditor.tooltips.autoHeight')" :min="1" :max="4096" @commit="setHeight"
              />
            </label>
          </TimelineTooltipAppearanceFields>
          <Button v-if="content.height !== undefined && !hasFreeElements" type="button" size="sm" variant="ghost" @click="setHeight(null)">
            {{ $t('timelineEditor.tooltips.autoHeight') }}
          </Button>
        </TimelineRecipePopover>
      </PopoverRoot>
    </template>
  </TimelineRecipeLayoutEditor>
  <p v-if="error" role="alert" class="text-xs text-destructive">
    {{ error }}
  </p>
</template>
