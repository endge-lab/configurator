<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import type { TimelineVisualField } from './timeline-visual-field'
import { evaluateTimelineRecipeExpression, isTimelineRecipeColor } from '@endge/core'
import { PopoverRoot, PopoverTrigger } from 'reka-ui'
import { computed, onScopeDispose, ref, watch } from 'vue'
import { cn } from '@/shared/tools/utils'
import { useTimelinePreviewEdits } from './timeline-preview-edits'
import TimelineRecipePopover from './TimelineRecipePopover.vue'
import TimelineVisualValueInput from './TimelineVisualValueInput.vue'

const props = defineProps<{
  modelValue?: string
  label: string
  fallback?: string
  swatch?: string
  binding?: TimelineVisualField
  disabled?: boolean
  /** Hides the hex text field and keeps only the swatch. */
  compact?: boolean
  class?: HTMLAttributes['class']
}>()
const emit = defineEmits<{ change: [value: string] }>()
const previewEdits = useTimelinePreviewEdits()
let endColorEdit: ((apply?: boolean) => void) | undefined

const hex = computed(() => normalize(props.modelValue) ?? normalize(props.fallback) ?? '#000000')
const colorText = computed(() => {
  const value = props.modelValue
  return value?.startsWith('#') ? value.toUpperCase() : value ?? hex.value.toUpperCase()
})
const preview = computed(() => {
  const source = props.binding?.source
  const value = source ? evaluateTimelineRecipeExpression(source, props.binding?.evaluate) : undefined
  return isTimelineRecipeColor(value) ? value : props.swatch
})
const inputClass = 'h-full w-full min-w-0 border-0 bg-transparent p-0 font-mono text-sm font-normal text-foreground shadow-none outline-none focus-visible:border-0 focus-visible:ring-0 dark:bg-transparent'
function parseColor(value: string): string | null | undefined {
  if (!value) {
    return null
  }
  const candidate = /^[\da-f]{3,4}$|^[\da-f]{6}$|^[\da-f]{8}$/i.test(value) ? `#${value}` : value
  return isTimelineRecipeColor(candidate) ? candidate : undefined
}

const draft = ref(hex.value)
watch(hex, (value) => {
  draft.value = value
})

function normalize(value: string | undefined): string | undefined {
  const color = value?.trim().toLowerCase()
  if (!color || !/^#[\da-f]{3,8}$/.test(color)) {
    return undefined
  }
  const digits = color.slice(1)
  if (digits.length === 3 || digits.length === 4) {
    return `#${[...digits.slice(0, 3)].map(digit => digit.repeat(2)).join('')}`
  }
  return digits.length >= 6 ? `#${digits.slice(0, 6)}` : undefined
}

function pick(event: Event): void {
  endColorEdit ??= previewEdits?.begin()
  emit('change', (event.target as HTMLInputElement).value)
}

function finishPick(): void {
  endColorEdit?.(true)
  endColorEdit = undefined
}

onScopeDispose(() => endColorEdit?.())

function commitText(): void {
  const value = normalize(draft.value.startsWith('#') ? draft.value : `#${draft.value}`)
  if (value && (value !== hex.value || props.swatch === 'transparent')) {
    emit('change', value)
  }
  else {
    draft.value = hex.value
  }
}
</script>

<template>
  <PopoverRoot v-if="compact && binding">
    <PopoverTrigger as-child>
      <button
        type="button" :aria-label="label" :disabled="disabled"
        :class="cn('grid size-8 shrink-0 place-items-center rounded-md border border-input bg-background shadow-xs dark:bg-input/30', props.class)"
      >
        <span class="size-6 rounded-[5px] border border-foreground/15" :style="{ background: preview || hex }" />
      </button>
    </PopoverTrigger>
    <TimelineRecipePopover class="w-56" @open-auto-focus.prevent>
      <TimelineColorField :label="label" :model-value="modelValue" :fallback="fallback" :swatch="swatch" :binding="binding" class="@md/settings:w-full" @change="emit('change', $event)" />
    </TimelineRecipePopover>
  </PopoverRoot>
  <div
    v-else
    :class="cn(
      'flex h-8 min-w-0 items-center gap-2 rounded-md border border-input bg-background pl-1 shadow-xs focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/50 dark:bg-input/30',
      compact ? 'w-8 justify-center pl-0' : 'w-full pr-2 @md/settings:w-32',
      disabled && 'pointer-events-none opacity-50',
      props.class,
    )"
  >
    <label
      class="relative size-6 shrink-0 cursor-pointer overflow-hidden rounded-[5px] border border-foreground/15" :style="preview === 'transparent'
        ? { background: 'conic-gradient(#cbd5e1 25%, #f8fafc 0 50%, #cbd5e1 0 75%, #f8fafc 0) 0 0 / 8px 8px' }
        : { background: preview || hex }"
    >
      <input
        type="color"
        class="absolute inset-0 size-full cursor-pointer opacity-0"
        :value="hex"
        :aria-label="label"
        :disabled="disabled"
        @input="pick"
        @change="finishPick"
      >
    </label>
    <TimelineVisualValueInput
      v-if="!compact && binding" :binding="binding" :value="colorText" :parse="parseColor"
      :label="label" :disabled="disabled" :input-class="inputClass" @commit="typeof $event === 'string' && emit('change', $event)"
    />
    <input
      v-else-if="!compact"
      v-model="draft"
      type="text"
      spellcheck="false"
      maxlength="9"
      class="h-full w-full min-w-0 bg-transparent font-mono text-sm font-normal text-foreground uppercase outline-none"
      :aria-label="label"
      :disabled="disabled"
      @change="commitText"
      @keydown.enter="($event.target as HTMLInputElement).blur()"
    >
  </div>
</template>
