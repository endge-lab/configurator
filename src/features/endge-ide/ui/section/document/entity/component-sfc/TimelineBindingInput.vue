<script setup lang="ts">
import type { ComponentSFCExpressionCompletionScope } from '@endge/core'
import { CalendarDays } from 'lucide-vue-next'
import { PopoverRoot, PopoverTrigger } from 'reka-ui'
import { computed, ref, watch } from 'vue'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import TimelineRecipeExpressionInput from './TimelineRecipeExpressionInput.vue'
import TimelineRecipePopover from './TimelineRecipePopover.vue'

const props = defineProps<{
  value: string
  binding?: boolean
  label: string
  scope: ComponentSFCExpressionCompletionScope
  bindings: Readonly<Record<string, unknown>>
  expressionExample?: string
  description?: string
  numeric?: boolean
  unit?: string
  alwaysBound?: boolean
  list?: string
  dateTime?: boolean
}>()
const emit = defineEmits<{ change: [value: string, binding: boolean] }>()

const calendarOpen = ref(false)

function explicitExpression(source: string): string | undefined {
  const wrapped = /^\$\{([\s\S]+)\}$/.exec(source)
  if (wrapped) {
    return wrapped[1].trim() || undefined
  }
  return /^(?:\$[a-z_]|(?:props|context)(?:\.|\[)|t\s*\()/i.test(source) ? source : undefined
}

function escapeLiteral(value: string): string {
  const prefix = /^\s*\\*/.exec(value)![0]
  const text = value.slice(prefix.length)
  return explicitExpression(text.trimEnd()) ? `${prefix}\\${text}` : value
}

const displayed = computed(() => {
  if (props.alwaysBound || props.numeric || props.dateTime) {
    return props.value
  }
  if (props.binding) {
    return explicitExpression(props.value.trim()) === props.value.trim() ? props.value : `\${${props.value}}`
  }
  return escapeLiteral(props.value)
})
const draft = ref(displayed.value)
watch(displayed, value => draft.value = value)

function commit() {
  const value = draft.value.trim()
  if (draft.value === displayed.value) {
    return
  }
  if (props.alwaysBound) {
    emit('change', explicitExpression(value) ?? value, true)
    return
  }
  if (props.numeric) {
    const number = value.replace(',', '.')
    const literal = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(number) && Number.isFinite(Number(number))
    emit('change', literal ? number : explicitExpression(value) ?? value, Boolean(value) && !literal)
    return
  }
  if (props.dateTime) {
    const literal = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?$/.test(value) && Number.isFinite(Date.parse(`${value}Z`))
    emit('change', literal ? value : explicitExpression(value) ?? value, Boolean(value) && !literal)
    return
  }

  const expression = explicitExpression(value)
  if (expression !== undefined) {
    emit('change', expression, true)
  }
  else {
    const literal = draft.value.replace(/^(\s*)\\/, '$1')
    emit('change', escapeLiteral(literal) === draft.value ? literal : draft.value, false)
  }
}

function chooseDate(event: Event) {
  emit('change', (event.target as HTMLInputElement).value, false)
  calendarOpen.value = false
}
</script>

<template>
  <div class="flex min-w-0 items-center gap-1">
    <TimelineRecipeExpressionInput
      v-model="draft" class="flex-1" :scope="scope" :label="label" :bindings="bindings"
      :list="draft.trimStart().startsWith('$') ? undefined : list"
      :placeholder="expressionExample" :description="description" :unit="unit"
      :input-class="scope === 'timeline-title' || scope === 'timeline-column' ? 'font-sans' : undefined"
      :replace-literal="!binding && !alwaysBound && !numeric && explicitExpression(draft.trim()) === undefined"
      @commit="commit"
    />
    <PopoverRoot v-if="dateTime" v-model:open="calendarOpen">
      <PopoverTrigger as-child>
        <Button
          type="button" variant="outline" size="icon" class="size-9 shrink-0 self-start text-muted-foreground"
          :aria-label="$t('timelineEditor.markers.chooseDateTime')"
          :data-tooltip="$t('timelineEditor.markers.chooseDateTime')"
        >
          <CalendarDays class="size-4" aria-hidden="true" />
        </Button>
      </PopoverTrigger>
      <TimelineRecipePopover align="end" :aria-label="$t('timelineEditor.markers.chooseDateTime')">
        <Input
          type="datetime-local" step="1" :model-value="binding ? '' : value"
          :aria-label="label" @change="chooseDate"
        />
      </TimelineRecipePopover>
    </PopoverRoot>
  </div>
</template>
