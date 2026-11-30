<script setup lang="ts">
import type { TimelineTooltipAppearanceField, TimelineTooltipDefinition } from '@endge/core'
import type { TimelineVisualFields } from './timeline-visual-field'
import { resolveTimelineTooltipAppearance } from '@endge/core'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import TimelineNumberField from './TimelineNumberField.vue'
import TimelineTooltipFillEditor from './TimelineTooltipFillEditor.vue'

const props = defineProps<{
  definition: TimelineTooltipDefinition
  bindings: Readonly<Record<string, unknown>>
  evaluate: (source: string) => unknown
  commit: (patch: Partial<TimelineTooltipDefinition>) => boolean
}>()
const { t } = useI18n()
const fields = computed(() => [
  { key: 'width', min: 80, max: 1000, label: t('timelineEditor.tooltips.width') },
  { key: 'padding', min: 0, max: 96, label: t('timelineEditor.tooltips.padding') },
  { key: 'radius', min: 0, max: 96, label: t('timelineEditor.tooltips.radius') },
] as const)

const rendered = computed(() => resolveTimelineTooltipAppearance(props.definition, props.evaluate))
const visualField: TimelineVisualFields<TimelineTooltipAppearanceField> = key => ({
  source: props.definition.expressions?.[key],
  bindings: props.bindings,
  scope: 'timeline-tooltip',
  evaluate: props.evaluate,
  update(source) {
    const expressions = { ...props.definition.expressions }
    if (source) {
      expressions[key] = source
    }
    else { delete expressions[key] }
    props.commit({ expressions: Object.keys(expressions).length ? expressions : undefined })
  },
})

function setNumber(field: typeof fields.value[number], value: number | null): void {
  if (value !== null) {
    props.commit({ [field.key]: Math.max(field.min, Math.min(field.max, value)) })
  }
}
</script>

<template>
  <TimelineTooltipFillEditor :fill="definition.background" :opacity="definition.opacity" :fields="visualField" :rendered-fill="rendered.background" @fill="commit({ background: $event })" @opacity="commit({ opacity: $event })" />
  <div class="grid grid-cols-2 gap-x-2 gap-y-1.5 border-t pt-2">
    <label v-for="field in fields" :key="field.key" class="grid min-w-0 gap-1 text-xs text-muted-foreground">
      {{ field.label }}
      <TimelineNumberField
        :label="field.label" :binding="visualField(field.key)" :min="field.min" :max="field.max"
        :model-value="definition[field.key]" @commit="setNumber(field, $event)"
      />
    </label>
    <slot />
  </div>
</template>
