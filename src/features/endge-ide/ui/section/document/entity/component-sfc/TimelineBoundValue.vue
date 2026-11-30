<script setup lang="ts">
import { CodeXml, FunctionSquare } from 'lucide-vue-next'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'

defineProps<{
  expression: string
}>()
const emit = defineEmits<{ open: [] }>()
</script>

<template>
  <div class="flex h-8 w-full min-w-0 items-center gap-2 rounded-md border border-dashed border-border bg-muted/40 pl-2.5 pr-1 text-sm">
    <FunctionSquare class="size-3.5 shrink-0 text-primary" aria-hidden="true" />
    <code class="min-w-0 flex-1 truncate font-mono text-sm text-foreground" :data-tooltip="expression">{{ expression }}</code>
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger as-child>
          <button
            type="button"
            class="grid size-6 shrink-0 place-items-center rounded text-muted-foreground outline-none hover:bg-background hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
            :aria-label="$t('timelineEditor.settingsUi.openSource')"
            @click="emit('open')"
          >
            <CodeXml class="size-3.5" aria-hidden="true" />
          </button>
        </TooltipTrigger>
        <TooltipContent>{{ $t('timelineEditor.settingsUi.openSource') }}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  </div>
</template>
