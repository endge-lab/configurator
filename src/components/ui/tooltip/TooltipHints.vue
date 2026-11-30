<script setup lang="ts">
import { useEventListener, useMutationObserver } from '@vueuse/core'
import { computed, shallowRef, useId, watch } from 'vue'

import { areTooltipsDisabled } from './flags'
import Tooltip from './Tooltip.vue'
import TooltipContent from './TooltipContent.vue'
import TooltipProvider from './TooltipProvider.vue'
import TooltipTrigger from './TooltipTrigger.vue'

const anchor = shallowRef<HTMLElement>()
const text = shallowRef('')
const descriptionId = useId()
const open = computed(() => Boolean(anchor.value && text.value))

function hintTarget(target: EventTarget | null): HTMLElement | undefined {
  if (!(target instanceof Element) || target.closest('[data-grace-area-trigger]')) {
    return
  }
  return target.closest<HTMLElement>('[data-tooltip]') ?? undefined
}

function show(target?: HTMLElement) {
  text.value = target?.getAttribute('data-tooltip')?.trim() ?? ''
  anchor.value = text.value ? target : undefined
}

function close() {
  show()
}

watch(anchor, (element, _, onCleanup) => {
  if (!element || element.getAttribute('aria-label') === text.value) {
    return
  }
  const descriptions = () => (element.getAttribute('aria-describedby') ?? '').split(/\s+/).filter(Boolean)
  element.setAttribute('aria-describedby', [...descriptions(), descriptionId].join(' '))
  onCleanup(() => {
    const remaining = descriptions().filter(id => id !== descriptionId)
    if (remaining.length) {
      element.setAttribute('aria-describedby', remaining.join(' '))
    }
    else {
      element.removeAttribute('aria-describedby')
    }
  })
})

useMutationObserver(anchor, () => show(anchor.value), { attributes: true, attributeFilter: ['data-tooltip'] })

if (!areTooltipsDisabled() && typeof document !== 'undefined') {
  useEventListener(document, 'pointerover', (event) => {
    if (event.pointerType !== 'touch') {
      show(hintTarget(event.target))
    }
  }, { capture: true, passive: true })
  useEventListener(document, 'pointerout', (event) => {
    const next = event.relatedTarget
    if (anchor.value && (!(next instanceof Node) || !anchor.value.contains(next))) {
      close()
    }
  }, { capture: true, passive: true })
  useEventListener(document, 'focusin', (event) => {
    if (event.target instanceof Element && event.target.matches(':focus-visible')) {
      show(hintTarget(event.target))
    }
  }, { capture: true })
  useEventListener(document, 'focusout', close, { capture: true })
  useEventListener(document, 'pointerdown', close, { capture: true, passive: true })
  useEventListener(document, 'scroll', close, { capture: true, passive: true })
}
</script>

<template>
  <TooltipProvider disable-hoverable-content>
    <Tooltip :open="open" @update:open="!$event && close()">
      <TooltipTrigger :reference="anchor" as-child>
        <span hidden aria-hidden="true" />
      </TooltipTrigger>
      <TooltipContent class="pointer-events-none z-[10001] max-w-80 whitespace-pre-line break-words" :collision-padding="8" hide-when-detached>
        <span :id="descriptionId" role="tooltip">{{ text }}</span>
      </TooltipContent>
    </Tooltip>
  </TooltipProvider>
</template>
