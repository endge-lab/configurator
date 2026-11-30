<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { PopoverContent, PopoverPortal } from 'reka-ui'
import { cn } from '@/shared/tools/utils'

defineOptions({ inheritAttrs: false })
const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <PopoverPortal>
    <PopoverContent
      side="top" :side-flip="false" :align-flip="false" align="start" :side-offset="6" :collision-padding="8"
      v-bind="$attrs"
      :class="cn('z-[10000] grid max-h-[var(--reka-popover-content-available-height)] max-w-[calc(100vw-1rem)] gap-2 overflow-auto overscroll-contain rounded-lg border bg-popover p-2.5 text-popover-foreground shadow-md outline-none', props.class)"
    >
      <slot />
    </PopoverContent>
  </PopoverPortal>
</template>
