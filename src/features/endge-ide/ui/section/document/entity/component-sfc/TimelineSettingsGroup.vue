<script setup lang="ts">
import { ChevronRight } from 'lucide-vue-next'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'

defineProps<{
  title?: string
  description?: string
}>()
const openModel = defineModel<boolean>('open', { default: true })
</script>

<template>
  <Collapsible v-slot="{ open }" v-model:open="openModel" class="min-w-0 rounded-lg border border-border/65 bg-border/45">
    <div
      v-if="title || $slots.actions"
      class="flex min-h-10 min-w-0 items-center gap-1 rounded-t-lg bg-border/75"
      :class="{ 'rounded-b-lg': !open }"
    >
      <h3 v-if="title" class="min-w-0 flex-1">
        <CollapsibleTrigger
          class="flex min-h-10 w-full cursor-pointer items-center justify-between gap-3 rounded-t-lg px-3 py-1.5 text-left text-sm font-semibold text-foreground outline-none hover:bg-border/50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset @md/settings:px-4"
          :class="{ 'rounded-b-lg': !open }"
        >
          <span class="truncate">{{ title }}</span>
          <ChevronRight class="size-4 shrink-0 text-muted-foreground transition-transform motion-reduce:transition-none" :class="{ 'rotate-90': open }" aria-hidden="true" />
        </CollapsibleTrigger>
      </h3>
      <div v-if="$slots.actions" v-show="open" class="ml-auto flex shrink-0 items-center gap-1 pr-3 @md/settings:pr-4">
        <slot name="actions" />
      </div>
    </div>
    <CollapsibleContent force-mount class="grid min-w-0 gap-1 px-3 py-2.5 data-[state=closed]:hidden @md/settings:px-4">
      <p v-if="description" class="text-xs leading-5 text-muted-foreground dark:text-foreground/90">
        {{ description }}
      </p>
      <slot />
    </CollapsibleContent>
  </Collapsible>
</template>
