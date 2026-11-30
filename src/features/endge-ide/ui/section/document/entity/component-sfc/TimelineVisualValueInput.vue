<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import type { TimelineVisualField } from './timeline-visual-field'
import { compileComponentSFCExpression } from '@endge/core'
import { nextTick, ref, watch } from 'vue'
import ComponentSFCExpressionInput from './ComponentSFCExpressionInput.vue'

const props = defineProps<{
  value: string
  binding: TimelineVisualField
  parse: (value: string) => string | number | null | undefined
  label: string
  id?: string
  placeholder?: string
  disabled?: boolean
  inputClass?: HTMLAttributes['class']
}>()
const emit = defineEmits<{ commit: [value: string | number | null] }>()
const draft = ref('')
const error = ref('')
watch([() => props.binding.source, () => props.value], ([source, value]) => {
  draft.value = source ?? value
  error.value = ''
}, { immediate: true })

function commit(): void {
  const source = draft.value.trim()
  if (source === (props.binding.source ?? props.value)) {
    return
  }
  if (!source && props.binding.source) {
    props.binding.update()
    return
  }
  const value = props.parse(source)
  if (value !== undefined) {
    const previous = props.binding.source
    emit('commit', value)
    if (previous) {
      void nextTick(() => {
        if (props.binding.source === previous) {
          props.binding.update()
        }
      })
    }
    return
  }
  const diagnostic = compileComponentSFCExpression(source).diagnostics.find(item => item.severity === 'error')
  if (diagnostic) {
    error.value = diagnostic.message
    return
  }
  props.binding.update(source)
}
</script>

<template>
  <ComponentSFCExpressionInput
    :id="id" v-model="draft" :scope="binding.scope ?? 'timeline-recipe'"
    :bindings="binding.bindings" :aria-label="label" :placeholder="placeholder" :disabled="disabled" :input-class="inputClass"
    :error="error" contextual-only @update:model-value="error = ''" @commit="commit"
  />
</template>
