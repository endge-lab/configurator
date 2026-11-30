<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import type { TimelineVisualField } from './timeline-visual-field'
import { cn } from '@/shared/tools/utils'
import TimelineVisualValueInput from './TimelineVisualValueInput.vue'

const props = defineProps<{
  modelValue?: number | string | null
  label: string
  id?: string
  unit?: string
  placeholder?: string | number
  min?: number | string
  max?: number | string
  step?: number | string
  commitOnInput?: boolean
  binding?: TimelineVisualField
  disabled?: boolean
  class?: HTMLAttributes['class']
}>()
const emit = defineEmits<{ commit: [value: number | null] }>()

const inputClass = 'h-8 w-full min-w-0 rounded-md border border-input bg-background px-2.5 text-sm font-normal tabular-nums text-foreground shadow-xs outline-none transition-[color,box-shadow] [appearance:textfield] placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-input/30 [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none'

function parseNumber(value: string): number | null | undefined {
  if (!value) {
    return null
  }
  if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(value)) {
    return undefined
  }
  const number = Number(value)
  return Number.isFinite(number) ? number : undefined
}

function commit(event: Event): void {
  const input = event.target as HTMLInputElement
  if (input.value === '') {
    emit('commit', null)
    return
  }
  const value = input.valueAsNumber
  if (Number.isFinite(value)) {
    emit('commit', value)
  }
}
</script>

<template>
  <div :class="cn('relative w-full min-w-0 @md/settings:w-32', props.class)">
    <TimelineVisualValueInput
      v-if="binding" :id="id" :binding="binding" :value="String(modelValue ?? '')" :parse="parseNumber"
      :label="label" :disabled="disabled" :placeholder="placeholder === undefined ? undefined : String(placeholder)"
      :input-class="cn(inputClass, unit && 'pr-8')" @commit="emit('commit', typeof $event === 'number' ? $event : null)"
    />
    <input
      v-else
      :id="id"
      type="number"
      :value="modelValue ?? ''"
      :placeholder="placeholder === undefined ? undefined : String(placeholder)"
      :aria-label="label"
      :min="min"
      :max="max"
      :step="step ?? 'any'"
      :disabled="disabled"
      :class="cn(inputClass, unit && 'pr-8')"
      @input="commitOnInput && commit($event)"
      @change="!commitOnInput && commit($event)"
      @keydown.enter="($event.target as HTMLInputElement).blur()"
    >
    <span v-if="unit" class="pointer-events-none absolute inset-y-0 right-2.5 flex items-center text-[11px] text-muted-foreground" aria-hidden="true">{{ unit }}</span>
  </div>
</template>
