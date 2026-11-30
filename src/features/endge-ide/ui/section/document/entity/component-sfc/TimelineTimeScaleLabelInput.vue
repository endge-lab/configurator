<script setup lang="ts">
import type { TimelineTimeScaleLabelToken } from '@endge/ui-vue'
import { ListFilter } from 'lucide-vue-next'
import { PopoverAnchor, PopoverContent, PopoverPortal, PopoverRoot } from 'reka-ui'
import { computed, nextTick, ref, useId } from 'vue'
import { useI18n } from 'vue-i18n'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'

const props = defineProps<{
  label: string
  modelValue?: string
  sample: string
  invalid: boolean
  formatTemplate: (template: string) => string
}>()
const emit = defineEmits<{ 'update:modelValue': [value: string] }>()
const { t } = useI18n()
const id = useId()

const variables = ['day', 'day:2', 'month', 'month:2', 'month:short', 'month:long', 'year', 'year:2', 'weekday:short', 'weekday:long', 'date', 'time', 'time:seconds', 'time:ms'] as const satisfies readonly TimelineTimeScaleLabelToken[]
const examples = ['{day} {month:short} · {time}', '{date}', '{month:long} {year}', '{time}', '{time:seconds}']
const fragment = ref<{ start: number, end: number, query: string }>()
const highlighted = ref(0)
const matches = computed(() => {
  const query = fragment.value?.query
  return query === undefined ? [] : variables.filter(variable => variable.startsWith(query))
})

function readFragment(input: HTMLInputElement): void {
  const caret = input.selectionStart ?? input.value.length
  const match = /\{([a-z0-9:]*)$/i.exec(input.value.slice(0, caret))
  const suffix = /^[a-z0-9:]*\}?/i.exec(input.value.slice(caret))?.[0] ?? ''
  fragment.value = match && caret === input.selectionEnd
    ? { start: match.index, end: caret + suffix.length, query: match[1]!.toLowerCase() }
    : undefined
  highlighted.value = 0
}

function inputValue(event: Event): void {
  const input = event.target as HTMLInputElement
  emit('update:modelValue', input.value)
  readFragment(input)
}

function tokenText(variable: TimelineTimeScaleLabelToken): string {
  return `{${variable}}`
}

function variableSample(variable: TimelineTimeScaleLabelToken): string {
  return props.formatTemplate(tokenText(variable))
}

function insert(variable: TimelineTimeScaleLabelToken, input = document.getElementById(id) as HTMLInputElement | null): void {
  const span = fragment.value
  if (!input || !span) {
    return
  }
  const token = tokenText(variable)
  emit('update:modelValue', input.value.slice(0, span.start) + token + input.value.slice(span.end))
  fragment.value = undefined
  void nextTick(() => {
    input.focus()
    input.setSelectionRange(span.start + token.length, span.start + token.length)
  })
}

function keyboard(event: KeyboardEvent): void {
  if (!matches.value.length) {
    return
  }
  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    event.preventDefault()
    const direction = event.key === 'ArrowDown' ? 1 : -1
    highlighted.value = (highlighted.value + direction + matches.value.length) % matches.value.length
    document.getElementById(`${id}-option-${highlighted.value}`)?.scrollIntoView({ block: 'nearest' })
  }
  else if (event.key === 'Enter') {
    event.preventDefault()
    insert(matches.value[highlighted.value]!, event.target as HTMLInputElement)
  }
  else if (event.key === 'Escape') {
    event.stopPropagation()
    fragment.value = undefined
  }
}
</script>

<template>
  <div class="grid min-w-0 gap-1">
    <div class="flex min-w-0 items-center gap-1">
      <PopoverRoot :open="matches.length > 0" @update:open="!$event && (fragment = undefined)">
        <PopoverAnchor as-child>
          <Input
            :id="id" :model-value="modelValue ?? ''"
            class="h-8 min-w-0 flex-1 bg-background px-2 font-mono text-xs"
            :placeholder="modelValue === undefined ? sample : undefined"
            :aria-label="label" :aria-invalid="invalid" :aria-describedby="`${id}-sample`"
            :aria-expanded="matches.length > 0" :aria-controls="matches.length ? `${id}-variables` : undefined"
            :aria-activedescendant="matches.length ? `${id}-option-${highlighted}` : undefined"
            role="combobox" aria-autocomplete="list" spellcheck="false"
            @input="inputValue" @keydown="keyboard" @click="readFragment($event.target as HTMLInputElement)" @blur="fragment = undefined"
          />
        </PopoverAnchor>
        <PopoverPortal>
          <PopoverContent
            :side-offset="4" align="start"
            class="z-[10002] max-h-52 min-w-44 overflow-auto rounded-md border bg-popover p-1 text-popover-foreground shadow-md"
            @open-auto-focus.prevent @close-auto-focus.prevent
          >
            <ul :id="`${id}-variables`" role="listbox" :aria-label="t('timelineEditor.timeScale.variables')">
              <li
                v-for="(variable, index) in matches" :id="`${id}-option-${index}`" :key="variable"
                role="option" :aria-selected="index === highlighted"
                class="flex cursor-pointer items-center justify-between gap-4 rounded px-2 py-1 text-xs hover:bg-accent"
                :class="{ 'bg-accent': index === highlighted }"
                @pointerdown.prevent @click="insert(variable)"
              >
                <code>{{ tokenText(variable) }}</code>
                <span class="text-muted-foreground">{{ variableSample(variable) }}</span>
              </li>
            </ul>
          </PopoverContent>
        </PopoverPortal>
      </PopoverRoot>
      <DropdownMenu>
        <DropdownMenuTrigger as-child>
          <Button
            type="button" size="icon" variant="ghost" class="size-8 shrink-0"
            :data-tooltip="t('timelineEditor.timeScale.examples')" :aria-label="t('timelineEditor.timeScale.examples')"
          >
            <ListFilter class="size-4" aria-hidden="true" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" class="z-[10002]">
          <DropdownMenuItem v-for="example in examples" :key="example" @select="emit('update:modelValue', example)">
            {{ formatTemplate(example) }}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
    <p :id="`${id}-sample`" class="text-xs" :class="invalid ? 'text-destructive' : 'text-muted-foreground'">
      {{ invalid ? t('timelineEditor.timeScale.templateError') : sample }}
    </p>
  </div>
</template>
