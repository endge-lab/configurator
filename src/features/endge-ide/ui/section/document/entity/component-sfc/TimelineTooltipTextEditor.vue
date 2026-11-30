<script setup lang="ts">
import type { TimelineTooltipText } from '@endge/core'
import { ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import TimelineColorField from './TimelineColorField.vue'
import TimelineRecipeExpressionInput from './TimelineRecipeExpressionInput.vue'

const props = defineProps<{ value: TimelineTooltipText, bindings: Readonly<Record<string, unknown>>, allowFormat?: boolean }>()
const emit = defineEmits<{ change: [value: TimelineTooltipText] }>()
const { t } = useI18n()
const draft = ref(props.value.value)
watch(() => props.value.value, (value) => {
  draft.value = value
})

function style(patch: NonNullable<TimelineTooltipText['style']>): void {
  emit('change', { ...props.value, style: { ...props.value.style, ...patch } })
}

function fontSize(event: Event): void {
  const size = (event.target as HTMLInputElement).valueAsNumber
  if (Number.isFinite(size)) {
    style({ size: Math.min(48, Math.max(8, size)) })
  }
}

function changeSource(): void {
  const expression = !props.value.expression
  const value = expression ? (draft.value.trim() ? JSON.stringify(draft.value) : '$task.title') : ''
  draft.value = value
  emit('change', { ...props.value, expression, value })
}
</script>

<template>
  <div class="grid min-w-0 gap-2">
    <div class="flex flex-wrap items-center gap-2">
      <select
        v-if="allowFormat"
        class="h-8 rounded-md border bg-background px-2 text-sm"
        :aria-label="t('timelineEditor.tooltips.content')"
        :value="value.format"
        @change="emit('change', { ...value, format: ($event.target as HTMLSelectElement).value as TimelineTooltipText['format'] })"
      >
        <option value="text">
          {{ t('timelineEditor.tooltips.text') }}
        </option>
        <option value="markdown">
          {{ t('timelineEditor.tooltips.markdown') }}
        </option>
      </select>
      <Button type="button" variant="outline" size="sm" :aria-pressed="value.expression ?? false" @click="changeSource">
        {{ value.expression ? t('timelineEditor.tooltips.expression') : t('timelineEditor.tooltips.literal') }}
      </Button>
    </div>
    <TimelineRecipeExpressionInput v-if="value.expression" v-model="draft" :label="t('timelineEditor.tooltips.content')" :bindings="bindings" @commit="emit('change', { ...value, value: draft })" />
    <Textarea
      v-else
      :aria-label="t('timelineEditor.tooltips.content')"
      class="min-h-20"
      :model-value="value.value"
      @change="emit('change', { ...value, value: ($event.target as HTMLTextAreaElement).value })"
    />
    <div class="flex flex-wrap items-center gap-2">
      <TimelineColorField compact :label="t('timelineEditor.tooltips.textColor')" :model-value="value.style?.color" fallback="#ffffff" @change="style({ color: $event })" />
      <Input type="number" class="h-8 w-16" min="8" max="48" :aria-label="t('timelineEditor.tooltips.fontSize')" :model-value="value.style?.size ?? 13" @change="fontSize" />
      <Button type="button" variant="outline" size="sm" class="font-bold" :aria-pressed="value.style?.bold ?? false" @click="style({ bold: !value.style?.bold })">
        {{ t('timelineEditor.tooltips.bold') }}
      </Button>
      <Button type="button" variant="outline" size="sm" class="italic" :aria-pressed="value.style?.italic ?? false" @click="style({ italic: !value.style?.italic })">
        {{ t('timelineEditor.tooltips.italic') }}
      </Button>
    </div>
  </div>
</template>
