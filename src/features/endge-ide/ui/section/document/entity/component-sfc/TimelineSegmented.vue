<script setup lang="ts" generic="TValue extends string">
import type { Component } from 'vue'
import { ref } from 'vue'

const props = defineProps<{
  modelValue: TValue
  options: readonly { value: TValue, label: string, icon?: Component }[]
  label: string
  disabled?: boolean
  iconOnly?: boolean
}>()
const emit = defineEmits<{ 'update:modelValue': [value: TValue] }>()
const buttons = ref<HTMLButtonElement[]>([])

function choose(value: TValue): void {
  if (!props.disabled && value !== props.modelValue) {
    emit('update:modelValue', value)
  }
}

function move(event: KeyboardEvent, index: number, delta: number): void {
  const count = props.options.length
  const next = (index + delta + count) % count
  const option = props.options[next]
  if (option) {
    event.preventDefault()
    choose(option.value)
    buttons.value[next]?.focus()
  }
}
</script>

<template>
  <div
    role="radiogroup"
    :aria-label="label"
    :aria-disabled="disabled || undefined"
    class="inline-flex h-8 max-w-full min-w-0 items-stretch gap-0.5 rounded-md bg-muted p-0.5"
    :class="{ 'opacity-50': disabled }"
  >
    <button
      v-for="(option, index) in options"
      :key="option.value"
      ref="buttons"
      type="button"
      role="radio"
      :aria-checked="option.value === modelValue"
      :aria-label="iconOnly ? option.label : undefined"
      :data-tooltip="iconOnly ? option.label : undefined"
      :tabindex="option.value === modelValue ? 0 : -1"
      :disabled="disabled"
      class="inline-flex min-w-0 items-center justify-center gap-1.5 rounded-[5px] px-2.5 text-sm font-medium text-muted-foreground outline-none transition-[color,background-color,box-shadow] hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 aria-checked:bg-background aria-checked:text-foreground aria-checked:shadow-xs"
      :class="{ 'px-2': iconOnly }"
      @click="choose(option.value)"
      @keydown.left="move($event, index, -1)"
      @keydown.up="move($event, index, -1)"
      @keydown.right="move($event, index, 1)"
      @keydown.down="move($event, index, 1)"
    >
      <slot name="icon" :option="option">
        <component :is="option.icon" v-if="option.icon" class="size-3.5 shrink-0" aria-hidden="true" />
      </slot>
      <span v-if="!iconOnly" class="truncate">{{ option.label }}</span>
    </button>
  </div>
</template>
