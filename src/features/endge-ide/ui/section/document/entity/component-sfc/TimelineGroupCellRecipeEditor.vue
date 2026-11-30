<script setup lang="ts">
import type { TimelineGroupColumnAppearance, TimelineRecipeLayout, TimelineRecipeLayoutVariant, TimelineRecipeTooltip } from '@endge/core'
import type { TimelineRecipeChartPreview } from '@endge/ui-vue'
import { compileComponentSFCExpression, createTimelineGroupCellRecipeLayout, Endge, evaluateComponentSFCExpression, TIMELINE_GROUPING_ID_PREFIX, timelineRecipeExpressions, timelineRecipeField, timelineRecipeTooltipExpressions } from '@endge/core'
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { Button } from '@/components/ui/button'
import TimelineRecipeLayoutEditor from './TimelineRecipeLayoutEditor.vue'
import TimelineRecipeLayoutVariantEditor from './TimelineRecipeLayoutVariantEditor.vue'
import TimelineSamplePreview from './TimelineSamplePreview.vue'
import TimelineScopedTooltipEditor from './TimelineScopedTooltipEditor.vue'
import TimelineSelectField from './TimelineSelectField.vue'

const props = defineProps<{
  columnId?: string
  columnWidth?: number
  groupingLevel?: number
  disabled?: boolean
  cellRecipe?: TimelineGroupColumnAppearance['cellRecipe']
  variantId?: string | null
  previews: readonly TimelineRecipeChartPreview[]
  previewSampleHost: HTMLElement | null
  previewError?: string
  bindings: Readonly<Record<string, unknown>>
  propNames: readonly string[]
  commit: (layout: TimelineRecipeLayout) => boolean
  commitTooltip?: (tooltip?: TimelineRecipeTooltip) => boolean
}>()

const sampleId = defineModel<string>('sampleGroup')
const { t } = useI18n()
const chartKey = ref('')
const chart = computed(() => props.previews.find(item => item.chartKey === chartKey.value) ?? props.previews[0])
const defaultLayout = createTimelineGroupCellRecipeLayout()
const layout = computed(() => props.cellRecipe?.layout ?? defaultLayout)
const variant = computed(() => layout.value.variants?.find(item => item.id === props.variantId))
const showLayout = computed(() => props.variantId !== undefined || !layout.value.variants?.length)
const tooltip = computed(() => props.variantId === undefined ? layout.value.tooltip : props.variantId === null ? layout.value.baseTooltip : variant.value?.tooltip)
const groups = computed(() => {
  const source = chart.value?.data.groups ?? []
  return props.groupingLevel === undefined
    ? source
    : source.filter(group =>
        timelineRecipeField(group, 'groupingLevel') === props.groupingLevel && group.id.startsWith(TIMELINE_GROUPING_ID_PREFIX))
})
const sample = computed(() => groups.value.find(group => group.id === sampleId.value) ?? groups.value[0])
const choices = computed(() => groups.value.map(group => ({
  value: group.id,
  label: groupLabel(group),
})))
const sampleJsonTitle = computed(() => {
  const title = t('timelineEditor.recipes.sampleGroupJson')
  return sample.value ? `${title} · ${groupLabel(sample.value)}` : title
})
const sampleCell = computed(() => {
  if (props.columnId !== undefined) {
    return chart.value?.sampleGroupCell?.(props.columnId, sample.value)
  }
  return { ...chart.value?.sampleGroupRow?.(sample.value), value: sample.value ? groupLabel(sample.value) : '' }
})
const bindings = computed(() => ({
  ...props.bindings,
  ...chart.value?.expressionBindings,
  $group: sample.value,
  $value: sampleCell.value?.value ?? '',
}))
const context = computed(() => chart.value?.expressionContext)
const timeline = computed(() => ({
  ...(chart.value?.expressionBindings?.$timeline as object | undefined),
  pointer: { area: 'group', columnId: props.columnId ?? null, groupId: sample.value?.id ?? null, variantId: variant.value?.id ?? null },
  selection: { taskIds: [], task: null },
}))
const tooltipBindings = computed(() => ({ ...bindings.value, $timeline: timeline.value }))
const expressions = computed(() => new Map([...new Set([...timelineRecipeExpressions(layout.value), ...timelineRecipeTooltipExpressions(layout.value)])].map(source => [
  source,
  compileComponentSFCExpression(source, {
    props: [...props.propNames],
    locals: [...Object.keys(context.value?.locals ?? {}), '$group', '$value', '$timeline'],
  }).value,
])))
const error = ref('')

function groupLabel(group: { id: string }): string {
  return String(timelineRecipeField(group, 'title') ?? timelineRecipeField(group, 'name') ?? group.id)
}

function evaluate(source: string): unknown {
  const value = expressions.value.get(source)
  if (value?.kind === 'literal') {
    return value.value
  }
  try {
    return value?.expression && evaluateComponentSFCExpression(value.expression, {
      props: context.value?.props ?? {},
      context: context.value?.context ?? Endge.context.runtimeSnapshot(),
      host: context.value?.host ?? null,
      dataScope: context.value?.dataScope ?? null,
      translate: context.value?.translate,
      locals: { ...context.value?.locals, $group: bindings.value.$group, $value: bindings.value.$value, $timeline: timeline.value },
    })
  }
  catch {
    return undefined
  }
}

function commit(layout: TimelineRecipeLayout): boolean {
  error.value = ''
  return props.commit(layout)
}

function commitVariant(id: string, patch: Partial<TimelineRecipeLayoutVariant>): boolean {
  return commit({ ...layout.value, variants: layout.value.variants?.map(item => item.id === id ? { ...item, ...patch } : item) })
}

function selectSample(id: string): void {
  sampleId.value = id
  if (props.groupingLevel !== undefined) {
    chart.value?.focusGroup?.(id)
  }
}
</script>

<template>
  <div class="grid min-w-0 gap-2">
    <Button
      v-if="showLayout && !variant && cellRecipe?.enabled === false" type="button" size="sm" variant="outline" class="justify-self-start" :disabled="disabled"
      @click="commit(layout)"
    >
      {{ $t('timelineEditor.appearance.enableSavedCellLayout') }}
    </Button>
    <TimelineRecipeLayoutVariantEditor
      v-if="variant" :key="variant.id" :variant="variant" :disabled="Boolean(disabled)" :bindings="bindings" :instants="[]"
      :cell="sample ?? {}" :width="Math.max(1, sampleCell?.width ?? columnWidth ?? 160)" :height="Math.max(1, sampleCell?.height ?? 36)"
      :evaluate="evaluate" :commit="commitVariant" @error="error = $event"
    />
    <TimelineRecipeLayoutEditor
      v-else-if="showLayout"
      :layout="layout" :cell="sample ?? {}" :bindings="bindings" :instants="[]" :disabled="disabled"
      :width="Math.max(1, sampleCell?.width ?? columnWidth ?? 160)" :height="Math.max(1, sampleCell?.height ?? 36)"
      :evaluate="evaluate" :commit="commit" @error="error = $event"
    />
    <TimelineScopedTooltipEditor
      v-if="tooltip && commitTooltip" :key="variantId ?? (variantId === null ? 'base' : 'column')"
      :definition="tooltip" :datum="sample ?? {}" :bindings="tooltipBindings" :evaluate="evaluate" :commit="commitTooltip"
    />
    <p v-if="error" role="alert" class="text-xs text-destructive">
      {{ error }}
    </p>
    <TimelineSamplePreview
      :host="previewSampleHost" :sample="sample" :choices="choices" kind="group"
      :label="$t('timelineEditor.appearance.sampleGroup')" :json-label="$t('timelineEditor.recipes.showSampleGroupJson')"
      :json-title="sampleJsonTitle" :empty-label="previewError ? undefined : $t('timelineEditor.recipes.noGroupExamples')"
      @select="selectSample"
    >
      <template #before>
        <TimelineSelectField
          v-if="previews.length > 1"
          class="w-32 max-w-full" :model-value="chartKey" :label="$t('timelineEditor.chart')"
          :options="previews.map(preview => ({ value: preview.chartKey, label: preview.chartKey }))"
          @update:model-value="chartKey = $event"
        />
      </template>
    </TimelineSamplePreview>
  </div>
</template>
