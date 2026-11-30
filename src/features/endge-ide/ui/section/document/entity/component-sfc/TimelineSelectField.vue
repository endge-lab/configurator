<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { computed } from 'vue'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { cn } from '@/shared/tools/utils'

const props = defineProps<{
  modelValue?: string | null
  options: readonly { value: string, label: string, disabled?: boolean }[]
  label: string
  openAbove?: boolean
  toolbar?: boolean
  id?: string
  placeholder?: string
  /** Label of the empty choice; the choice emits an empty string. */
  emptyLabel?: string
  disabled?: boolean
  class?: HTMLAttributes['class']
}>()
const emit = defineEmits<{ 'update:modelValue': [value: string] }>()

// Reka Select reserves the empty string for "no selection".
const EMPTY = '__timeline-settings-empty__'
const selected = computed({
  get: () => {
    const value = props.modelValue ?? ''
    if (value === '') {
      return props.emptyLabel === undefined ? undefined : EMPTY
    }
    return value
  },
  set: (value) => {
    const next = value === EMPTY || value === undefined ? '' : String(value)
    if (next !== (props.modelValue ?? '')) {
      emit('update:modelValue', next)
    }
  },
})
const unknown = computed(() => {
  const value = props.modelValue ?? ''
  return value && !props.options.some(option => option.value === value) ? value : undefined
})
</script>

<template>
  <Select v-model="selected" :disabled="disabled">
    <SelectTrigger
      :id="id" size="sm" :aria-label="label"
      :class="cn(
        'h-8 min-w-0 text-sm font-normal text-foreground',
        toolbar
          ? 'w-auto shrink-0 gap-1.5 border-transparent px-2 shadow-none hover:bg-accent data-[state=open]:bg-primary/10 data-[state=open]:text-primary'
          : 'w-full bg-background @md/settings:w-56',
        props.class,
      )"
    >
      <slot name="trigger">
        <SelectValue :placeholder="placeholder ?? emptyLabel" class="truncate" />
      </slot>
    </SelectTrigger>
    <SelectContent
      class="z-[10002]" :side="openAbove ? 'top' : undefined"
      :side-flip="!openAbove" :align-flip="!openAbove"
    >
      <SelectItem v-if="emptyLabel !== undefined" :value="EMPTY" class="text-sm">
        {{ emptyLabel }}
      </SelectItem>
      <SelectItem v-if="unknown" :value="unknown" class="font-mono text-sm">
        {{ unknown }}
      </SelectItem>
      <SelectItem v-for="option in options" :key="option.value" :value="option.value" :disabled="option.disabled" class="text-sm">
        <slot name="option" :option="option">
          {{ option.label }}
        </slot>
      </SelectItem>
    </SelectContent>
  </Select>
</template>
