<script setup lang="ts">
import type { TimelineSettingsField } from './timeline-settings-field'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import TimelineColorField from './TimelineColorField.vue'
import TimelineNumberField from './TimelineNumberField.vue'
import TimelineSelectField from './TimelineSelectField.vue'

const props = defineProps<{
  field: TimelineSettingsField
  /** Value authored in this component; undefined means "not set here". */
  value: unknown
  /** Value that applies when nothing is set here (preset value or default). */
  inherited?: unknown
  id?: string
  disabled?: boolean
  /** Shows the effective value directly in the select. */
  hideDefaultOption?: boolean
}>()
const emit = defineEmits<{ commit: [value: string | number | boolean | null] }>()
const { t } = useI18n()

const effective = computed(() => props.value ?? props.inherited ?? props.field.fallback)
const options = computed(() => (props.field.values ?? []).map(value => ({ value, label: props.field.valueLabels?.[value] ?? value })))
const inheritedText = computed(() => {
  const value = props.inherited ?? props.field.fallback
  if (value === undefined || value === null || value === '') {
    return undefined
  }
  return typeof value === 'string' ? props.field.valueLabels?.[value] ?? value : String(value)
})
const emptyLabel = computed(() => {
  if (props.hideDefaultOption || (props.inherited === undefined && props.field.fallback !== undefined)) {
    return undefined
  }
  return inheritedText.value
    ? t('timelineEditor.settingsUi.defaultValue', { value: inheritedText.value })
    : t('timelineEditor.default')
})

function scalar(value: unknown): string | number | undefined {
  return typeof value === 'string' || typeof value === 'number' ? value : undefined
}
</script>

<template>
  <Switch
    v-if="field.type === 'boolean'"
    :id="id"
    :disabled="disabled"
    :checked="effective === true"
    :aria-label="field.label"
    @update:checked="emit('commit', $event)"
  />
  <TimelineSelectField
    v-else-if="field.type === 'select'"
    :id="id"
    :disabled="disabled"
    :model-value="typeof value === 'string' ? value : emptyLabel === undefined ? scalar(effective)?.toString() : ''"
    :options="options"
    :label="field.label"
    :empty-label="emptyLabel"
    @update:model-value="emit('commit', $event === '' ? null : $event)"
  />
  <TimelineNumberField
    v-else-if="field.type === 'number'"
    :id="id"
    :disabled="disabled"
    :model-value="scalar(value)"
    :placeholder="inheritedText ?? field.placeholder"
    :unit="field.unit"
    :label="field.label"
    @commit="emit('commit', $event)"
  />
  <TimelineColorField
    v-else-if="field.type === 'color'"
    :disabled="disabled"
    :model-value="typeof effective === 'string' ? effective : undefined"
    :label="field.label"
    @change="emit('commit', $event)"
  />
  <Input
    v-else
    :id="id"
    :disabled="disabled"
    :model-value="scalar(field.allowEmptyText ? effective : value)"
    :placeholder="field.allowEmptyText ? field.placeholder : inheritedText ?? field.placeholder"
    :aria-label="field.label"
    class="h-8 w-full min-w-0 text-sm font-normal text-foreground md:text-sm @md/settings:w-56"
    @change="emit('commit', ($event.target as HTMLInputElement).value || (field.allowEmptyText ? '' : null))"
  />
</template>
