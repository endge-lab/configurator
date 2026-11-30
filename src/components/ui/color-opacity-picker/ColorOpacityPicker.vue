<script setup lang="ts">
import { ChevronDown } from 'lucide-vue-next'
import { PopoverContent, PopoverPortal, PopoverRoot, PopoverTrigger } from 'reka-ui'
import { computed, useId } from 'vue'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

const props = withDefaults(defineProps<{
  id?: string
  label: string
  color?: string
  fallback?: string
  opacity?: number
  disabled?: boolean
  openAbove?: boolean
  hideOpacity?: boolean
  swatches?: readonly string[]
}>(), { opacity: 1, fallback: '#000000' })
const emit = defineEmits<{ color: [value: string], opacity: [value: number] }>()
const idPrefix = useId()
const hex = computed(() => normalizeHex(props.color) ?? normalizeHex(props.fallback) ?? '#000000')
const percent = computed(() => Math.round(Math.min(1, Math.max(0, props.opacity)) * 100))

function normalizeHex(value?: string): string | undefined {
  const digits = value?.trim().replace(/^#/, '').toLowerCase()
  if (digits && /^(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/.test(digits)) {
    return digits.length < 6
      ? `#${[...digits.slice(0, 3)].map(digit => digit.repeat(2)).join('')}`
      : `#${digits.slice(0, 6)}`
  }
}

function commitColor(event: Event): void {
  const input = event.target as HTMLInputElement
  const color = normalizeHex(input.value)
  input.value = color ?? hex.value
  if (color && color !== hex.value) {
    emit('color', color)
  }
}

function commitOpacity(event: Event): void {
  const input = event.target as HTMLInputElement
  const value = Number.isFinite(input.valueAsNumber) ? Math.round(Math.min(100, Math.max(0, input.valueAsNumber))) : percent.value
  input.value = String(value)
  if (value !== percent.value) {
    emit('opacity', value / 100)
  }
}
</script>

<template>
  <PopoverRoot>
    <PopoverTrigger as-child>
      <Button :id="id" type="button" size="sm" variant="outline" :aria-label="label" :disabled="disabled" class="h-8 shrink-0 gap-1.5 px-1.5">
        <span class="color-swatch relative size-5 overflow-hidden rounded border border-foreground/15" aria-hidden="true">
          <span class="absolute inset-0" :style="{ opacity }">
            <slot name="swatch">
              <span class="absolute inset-0" :style="{ backgroundColor: color || hex }" />
            </slot>
          </span>
        </span>
        <ChevronDown class="size-3 text-muted-foreground" aria-hidden="true" />
      </Button>
    </PopoverTrigger>
    <PopoverPortal>
      <PopoverContent
        :align="openAbove ? 'start' : 'end'" :side="openAbove ? 'top' : undefined" :side-flip="!openAbove"
        :side-offset="5" :collision-padding="8" :aria-label="label"
        :class="{ 'max-h-[var(--reka-popover-content-available-height)] overflow-y-auto overscroll-contain': openAbove }"
        class="z-[10001] grid w-56 max-w-[calc(100vw-1rem)] gap-2 rounded-lg border bg-popover p-2.5 text-popover-foreground shadow-lg"
      >
        <div v-if="swatches?.length" class="grid grid-cols-8 gap-1">
          <button
            v-for="swatch in swatches" :key="swatch" type="button" :aria-label="swatch" :aria-pressed="swatch === hex"
            class="aspect-square rounded border border-foreground/20 outline-none focus-visible:ring-2 focus-visible:ring-ring aria-pressed:ring-1 aria-pressed:ring-ring aria-pressed:ring-offset-1"
            :style="{ backgroundColor: swatch }" @click="emit('color', swatch)"
          />
        </div>
        <div v-if="color !== undefined" class="flex items-center gap-2">
          <input v-if="!swatches?.length" type="color" :value="hex" :aria-label="label" class="size-8 shrink-0 cursor-pointer rounded-md border border-input bg-background p-0.5" @input="commitColor">
          <Input
            :model-value="hex" :aria-label="$t('colorOpacityPicker.hex')" maxlength="7" spellcheck="false"
            class="h-8 min-w-0 font-mono uppercase" @change="commitColor" @keydown.enter="($event.target as HTMLInputElement).blur()"
          />
        </div>
        <div v-if="!hideOpacity" class="flex min-w-0 items-center gap-2">
          <label :for="`${idPrefix}-alpha`" class="text-xs font-medium">{{ $t('colorOpacityPicker.alpha') }}</label>
          <input
            :aria-label="$t('colorOpacityPicker.opacity')" type="range" min="0" max="100" step="1" :value="percent"
            class="min-w-0 flex-1 accent-primary" @change="commitOpacity"
          >
          <div class="relative w-16 shrink-0">
            <Input
              :id="`${idPrefix}-alpha`" type="number" min="0" max="100" step="1" :model-value="percent"
              class="h-8 pr-5 text-right tabular-nums" @change="commitOpacity" @keydown.enter="($event.target as HTMLInputElement).blur()"
            />
            <span class="pointer-events-none absolute inset-y-0 right-1.5 flex items-center text-xs text-muted-foreground after:content-['%']" aria-hidden="true" />
          </div>
        </div>
        <slot name="footer" />
      </PopoverContent>
    </PopoverPortal>
  </PopoverRoot>
</template>

<style scoped>
.color-swatch {
  background: conic-gradient(#cbd5e1 25%, #f8fafc 0 50%, #cbd5e1 0 75%, #f8fafc 0) 0 0 / 8px 8px;
}
</style>
