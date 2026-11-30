<script setup lang="ts" generic="T extends string | number">
import type { TimelineAppearanceValue } from '@endge/core'
import { computed } from 'vue'
import TimelineBindingInput from './TimelineBindingInput.vue'
import TimelineColorField from './TimelineColorField.vue'
import TimelineSettingsRow from './TimelineSettingsRow.vue'

const props = defineProps<{
  value?: TimelineAppearanceValue<T>
  fallback: T
  label: string
  bindings: Readonly<Record<string, unknown>>
  color?: boolean
  example?: string
}>()
const emit = defineEmits<{ change: [value: TimelineAppearanceValue<T> | undefined] }>()
const bound = computed(() => typeof props.value === 'object')
const text = computed(() => typeof props.value === 'object' ? props.value.expression : String(props.value ?? ''))
const colorValue = computed(() => /^#[0-9a-f]{6}$/i.test(text.value) ? text.value : String(props.fallback))

function set(value: string, binding: boolean) {
  if (binding) {
    if (value.trim()) {
      emit('change', { expression: value.trim() })
    }
  }
  else if (value === '') {
    emit('change', undefined)
  }
  else if (typeof props.fallback === 'number') {
    const number = Number(value)
    if (Number.isFinite(number) && number >= 0) {
      emit('change', number as T)
    }
  }
  else {
    emit('change', value as T)
  }
}
</script>

<template>
  <TimelineSettingsRow :label="label">
    <div class="flex w-full min-w-0 items-center gap-1.5 @md/settings:max-w-72">
      <TimelineColorField
        v-if="color && !bound" compact
        :model-value="colorValue" :label="label"
        @change="set($event, false)"
      />
      <TimelineBindingInput
        class="min-w-0 flex-1" :value="text" :label="label" :binding="bound" :bindings="bindings"
        scope="timeline-column" :numeric="typeof fallback === 'number'" :expression-example="example ?? (fallback === '' ? undefined : String(fallback))"
        @change="set"
      />
    </div>
  </TimelineSettingsRow>
</template>
