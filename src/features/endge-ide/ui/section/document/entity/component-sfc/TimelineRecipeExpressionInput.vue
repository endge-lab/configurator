<script setup lang="ts">
import type { ComponentSFCExpressionCompletionScope } from '@endge/core'
import type { HTMLAttributes } from 'vue'
import { Endge, resolveComponentSFCExpressionCompletions } from '@endge/core'
import { Braces, Search } from 'lucide-vue-next'
import { ComboboxContent, ComboboxInput, ComboboxItem, ComboboxRoot, ComboboxViewport, ComboboxVirtualizer, PopoverRoot, PopoverTrigger } from 'reka-ui'
import { computed, ref, useId, watch } from 'vue'
import { Button } from '@/components/ui/button'
import { cn } from '@/shared/tools/utils'
import ComponentSFCExpressionInput from './ComponentSFCExpressionInput.vue'
import TimelineRecipePopover from './TimelineRecipePopover.vue'

const props = defineProps<{
  modelValue: string
  bindings: Readonly<Record<string, unknown>>
  label: string
  placeholder?: string
  scope?: ComponentSFCExpressionCompletionScope
  description?: string
  inputClass?: HTMLAttributes['class']
  list?: string
  unit?: string
  replaceLiteral?: boolean
}>()
const emit = defineEmits<{ 'update:modelValue': [value: string], 'commit': [] }>()
const descriptionId = useId()
const editor = ref<InstanceType<typeof ComponentSFCExpressionInput>>()
const open = ref(false)
const query = ref('')
let position: ReturnType<NonNullable<typeof editor.value>['selectionRange']> | undefined
let inserting = false

const catalog = computed(() => {
  if (!open.value) {
    return []
  }
  const context = Endge.context.runtimeSnapshot()
  const configurations = Endge.configurationSchema.list()
  const roots = { ...props.bindings, $context: context }
  const entries: { path: string, detail: string }[] = []
  const parents = new Set<object>()
  const descend = (path: string, value: unknown) => {
    const object = value && typeof value === 'object' ? value : null
    if (object && parents.has(object)) {
      return
    }
    if (object) {
      parents.add(object)
    }
    const source = path ? `${path}.` : ''
    for (const suggestion of resolveComponentSFCExpressionCompletions({
      source,
      cursor: source.length,
      scope: props.scope ?? 'timeline-recipe',
      bindings: props.bindings,
      context,
      configurations,
    })) {
      const reference = `${source}${suggestion.label}`
      entries.push({ path: reference, detail: suggestion.documentation ?? suggestion.detail })
      const child = value != null ? Object(value)[suggestion.label] : undefined
      if (child !== undefined || !path || reference.startsWith('$timeline.')) {
        descend(reference, child)
      }
    }
    if (object) {
      parents.delete(object)
    }
  }
  descend('', roots)
  return entries
})

const filtered = computed(() => {
  const search = query.value.trim().toLocaleLowerCase()
  return catalog.value.filter(item => !search || `${item.path} ${item.detail}`.toLocaleLowerCase().includes(search))
})

watch(open, (value) => {
  if (!value) {
    query.value = ''
  }
})

function restoreFocus(event: Event) {
  if (inserting) {
    event.preventDefault()
    inserting = false
  }
}

function capturePosition() {
  position = editor.value?.selectionRange()
  if (!position || position.start !== position.end) {
    return
  }
  if (props.replaceLiteral) {
    position = { start: 0, end: props.modelValue.length }
    return
  }
  try {
    const literal: unknown = JSON.parse(props.modelValue)
    if (literal === null || typeof literal !== 'object') {
      position = { start: 0, end: props.modelValue.length }
    }
  }
  catch {
    // Keep the caret when editing an expression rather than a default literal.
  }
}

function choose(reference: unknown) {
  if (typeof reference !== 'string' || !reference) {
    return
  }
  inserting = true
  open.value = false
  editor.value?.insertReference(reference, position)
}
</script>

<template>
  <div class="grid w-full min-w-0 gap-1">
    <div class="relative min-w-0">
      <ComponentSFCExpressionInput
        ref="editor"
        :model-value="modelValue"
        :scope="scope ?? 'timeline-recipe'"
        :bindings="bindings"
        :aria-label="label"
        :aria-describedby="description ? descriptionId : undefined"
        :input-class="cn('h-9 w-full bg-background ps-10 font-mono text-sm font-normal text-foreground md:text-sm', unit && 'pe-10', inputClass)"
        :placeholder="placeholder"
        :list="list"
        @update:model-value="emit('update:modelValue', $event)"
        @commit="emit('commit')"
      />
      <span v-if="unit" class="pointer-events-none absolute inset-y-0 end-2.5 flex items-center text-[11px] text-muted-foreground" aria-hidden="true">{{ unit }}</span>
      <PopoverRoot v-model:open="open">
        <PopoverTrigger as-child>
          <Button
            type="button"
            size="icon"
            variant="ghost"
            class="absolute inset-y-1 start-1 size-7 text-muted-foreground aria-expanded:bg-accent aria-expanded:text-accent-foreground"
            :aria-label="$t('timelineEditor.recipes.referencePicker')"
            :data-tooltip="$t('timelineEditor.recipes.referencePicker')"
            @mousedown.prevent
            @click="capturePosition"
          >
            <Braces class="size-4" aria-hidden="true" />
          </Button>
        </PopoverTrigger>
        <TimelineRecipePopover
          :aria-label="$t('timelineEditor.recipes.referencePicker')" align="start"
          class="z-[10003] w-96 p-0" @close-auto-focus="restoreFocus"
        >
          <ComboboxRoot v-model:open="open" ignore-filter @update:model-value="choose">
            <div class="flex items-center gap-2 border-b px-3">
              <Search class="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              <ComboboxInput
                v-model="query"
                class="h-10 min-w-0 flex-1 bg-transparent text-xs outline-none placeholder:text-muted-foreground"
                :aria-label="$t('timelineEditor.recipes.referenceSearch')"
                :placeholder="$t('timelineEditor.recipes.referenceSearch')"
              />
            </div>
            <ComboboxContent>
              <ComboboxViewport v-if="filtered.length" class="max-h-[min(16rem,45vh)] w-full min-w-0 overscroll-contain p-1.5">
                <ComboboxVirtualizer v-slot="{ option }" :options="filtered" :estimate-size="48" :text-content="item => item.path">
                  <ComboboxItem :value="option.path" class="flex h-12 w-full min-w-0 cursor-pointer flex-col items-start justify-center gap-0.5 rounded-md px-2.5 text-left outline-none data-highlighted:bg-accent data-highlighted:text-accent-foreground">
                    <code class="block w-full truncate font-mono text-xs font-medium leading-4">{{ option.path }}</code>
                    <span class="block w-full truncate text-xs leading-4 text-muted-foreground">{{ option.detail }}</span>
                  </ComboboxItem>
                </ComboboxVirtualizer>
              </ComboboxViewport>
              <p v-else class="px-3 py-4 text-center text-xs text-muted-foreground">
                {{ $t('uiText.nothingFound1e1b70b1') }}
              </p>
            </ComboboxContent>
          </ComboboxRoot>
        </TimelineRecipePopover>
      </PopoverRoot>
    </div>
    <p v-if="description" :id="descriptionId" :title="description" class="truncate text-xs leading-4 text-muted-foreground">
      {{ description }}
    </p>
  </div>
</template>
