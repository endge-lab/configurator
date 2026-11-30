<script setup lang="ts">
import { CircleHelp } from 'lucide-vue-next'

import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'

defineProps<{ hint: string }>()
</script>

<template>
  <TooltipProvider>
    <Tooltip disable-hoverable-content>
      <TooltipTrigger as-child>
        <span
          tabindex="0" role="img" :aria-label="hint"
          class="grid size-5 shrink-0 place-items-center rounded text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
        >
          <CircleHelp class="size-3.5" aria-hidden="true" />
        </span>
      </TooltipTrigger>
      <TooltipContent class="z-[10001] max-w-64 animate-none whitespace-pre-line">
        {{ hint }}
      </TooltipContent>
    </Tooltip>
  </TooltipProvider>
</template>
