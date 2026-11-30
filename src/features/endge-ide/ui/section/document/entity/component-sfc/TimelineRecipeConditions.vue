<script setup lang="ts">
import { FunctionSquare } from 'lucide-vue-next'
import { useId } from 'vue'

defineProps<{ active?: boolean }>()
const open = defineModel<boolean>({ default: false })
const id = useId()
</script>

<template>
  <div class="grid min-w-0 gap-1.5 border-t border-border/70 pt-2">
    <div class="flex min-w-0 items-center justify-between gap-2">
      <slot name="label" />
      <button
        type="button" :aria-expanded="open" :aria-controls="id"
        class="ml-auto inline-flex h-7 items-center gap-1.5 rounded-md border border-border/70 px-2 text-xs font-medium text-muted-foreground outline-none hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 aria-expanded:bg-accent aria-expanded:text-foreground"
        :class="{ 'border-primary/35 text-primary': active }"
        @click="open = !open"
      >
        <FunctionSquare class="size-3.5 shrink-0" aria-hidden="true" />
        {{ $t('timelineEditor.recipes.conditionsShort') }}
      </button>
    </div>
    <div v-if="open" :id="id" class="grid min-w-0 divide-y divide-border/60">
      <slot />
    </div>
  </div>
</template>
