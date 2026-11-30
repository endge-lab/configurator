<script setup lang="ts">
import type { TimelineVisualField } from './timeline-visual-field'
import { compileComponentSFCExpression } from '@endge/core'
import { ContextMenuContent, ContextMenuItem, ContextMenuPortal, ContextMenuRoot, ContextMenuTrigger, PopoverAnchor, PopoverRoot } from 'reka-ui'
import { computed, nextTick, ref } from 'vue'
import ComponentSFCExpressionInput from './ComponentSFCExpressionInput.vue'
import TimelineRecipePopover from './TimelineRecipePopover.vue'

const props = defineProps<{
  label: string
  value: boolean
  binding?: TimelineVisualField
}>()
const emit = defineEmits<{ change: [value: boolean] }>()

const open = ref(false)
const draft = ref('')
const error = ref('')
const expressionIndicator = 'ƒx'
const checked = computed(() => props.binding?.source && typeof props.binding.resolved === 'boolean'
  ? props.binding.resolved
  : props.value)
let editing: TimelineVisualField | undefined
let openAfterMenu = false

function openEditor(): void {
  editing = props.binding
  draft.value = editing?.source ?? ''
  error.value = ''
  open.value = true
}

function activate(): void {
  if (props.binding?.source) {
    if (open.value) {
      open.value = false
    }
    else {
      openEditor()
    }
  }
  else {
    emit('change', !props.value)
  }
}

function scheduleOpen(): void {
  openAfterMenu = true
}

function afterMenuClose(event: Event): void {
  if (openAfterMenu) {
    event.preventDefault()
    openAfterMenu = false
    void nextTick(openEditor)
  }
}

function commit(): void {
  const source = draft.value.trim()
  if (!editing || !source || source === props.binding?.source) {
    return
  }
  const diagnostic = compileComponentSFCExpression(source).diagnostics.find(item => item.severity === 'error')
  if (diagnostic) {
    error.value = diagnostic.message
    return
  }
  editing.update(source)
}
</script>

<template>
  <PopoverRoot v-model:open="open">
    <PopoverAnchor as-child>
      <span class="relative inline-flex shrink-0">
        <ContextMenuRoot :modal="false">
          <ContextMenuTrigger as-child :disabled="!binding">
            <span class="inline-flex">
              <slot :checked="checked" :activate="activate" :expanded="binding?.source || open ? open : undefined" />
            </span>
          </ContextMenuTrigger>
          <ContextMenuPortal v-if="binding">
            <ContextMenuContent
              class="z-[10002] min-w-40 rounded-md border bg-popover p-1 text-popover-foreground shadow-md"
              @close-auto-focus="afterMenuClose"
            >
              <ContextMenuItem
                v-if="binding.source" class="cursor-pointer rounded-sm px-2 py-1.5 text-sm outline-none data-[highlighted]:bg-accent"
                @select="binding.update()"
              >
                {{ $t('timelineEditor.recipes.removeToggleExpression') }}
              </ContextMenuItem>
              <ContextMenuItem
                v-else class="cursor-pointer rounded-sm px-2 py-1.5 text-sm outline-none data-[highlighted]:bg-accent"
                @select="scheduleOpen"
              >
                {{ $t('timelineEditor.recipes.setToggleExpression') }}
              </ContextMenuItem>
            </ContextMenuContent>
          </ContextMenuPortal>
        </ContextMenuRoot>
        <span
          v-if="binding?.source" aria-hidden="true"
          class="pointer-events-none absolute -right-0.5 -top-0.5 rounded bg-popover px-0.5 text-[8px] font-semibold leading-none text-primary ring-1 ring-border"
        >{{ expressionIndicator }}</span>
      </span>
    </PopoverAnchor>
    <TimelineRecipePopover v-if="binding" class="w-64" :aria-label="label">
      <label class="grid min-w-0 gap-1.5 text-xs">
        {{ label }}
        <ComponentSFCExpressionInput
          v-model="draft" :scope="binding.scope ?? 'timeline-recipe'" :bindings="binding.bindings"
          :aria-label="label" :error="error" placeholder="true / false" contextual-only
          input-class="h-8 bg-background text-sm" @update:model-value="error = ''" @commit="commit"
        />
      </label>
      <p v-if="error" role="alert" class="text-xs text-destructive">
        {{ error }}
      </p>
    </TimelineRecipePopover>
  </PopoverRoot>
</template>
