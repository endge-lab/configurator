<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { injectPopoverRootContext, PopoverContent, PopoverPortal } from 'reka-ui'
import { onScopeDispose, watch } from 'vue'
import { cn } from '@/shared/tools/utils'
import { useTimelinePreviewEdits } from './timeline-preview-edits'

defineOptions({ inheritAttrs: false })
const props = defineProps<{ class?: HTMLAttributes['class'] }>()
const popover = injectPopoverRootContext()
const previewEdits = useTimelinePreviewEdits()
let endEdit: (() => void) | undefined

function finishEdit(): void {
  endEdit?.()
  endEdit = undefined
}

watch(popover.open, (open) => {
  if (open) {
    endEdit = previewEdits?.begin()
  }
  else {
    finishEdit()
  }
}, { immediate: true, flush: 'sync' })
onScopeDispose(finishEdit)

function acceptInput(event: KeyboardEvent): void {
  const input = event.target
  if (event.defaultPrevented || event.isComposing || !(input instanceof HTMLInputElement)
    || !['text', 'number', 'range', 'search', 'date', 'time', 'datetime-local'].includes(input.type)) {
    return
  }
  event.preventDefault()
  input.blur()
  popover.onOpenChange(false)
}

function commitFocusedField(event: Event): void {
  const field = document.activeElement
  if (!event.defaultPrevented && (field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement)
    && document.getElementById(popover.contentId)?.contains(field)) {
    field.blur()
  }
}
</script>

<template>
  <PopoverPortal>
    <PopoverContent
      side="top" :side-flip="false" :align-flip="false" align="start" :side-offset="6" :collision-padding="8"
      v-bind="$attrs"
      :class="cn('z-[10000] grid max-h-[var(--reka-popover-content-available-height)] max-w-[calc(100vw-1rem)] gap-2 overflow-auto overscroll-contain rounded-lg border bg-popover p-2.5 text-popover-foreground shadow-md outline-none', props.class)"
      @keydown.enter="acceptInput"
      @interact-outside="commitFocusedField"
    >
      <slot />
    </PopoverContent>
  </PopoverPortal>
</template>
