<script setup lang="ts">
import type { Component } from 'vue'
import { PopoverRoot, PopoverTrigger } from 'reka-ui'
import TimelineRecipePopover from './TimelineRecipePopover.vue'
import TimelineRecipeToolButton from './TimelineRecipeToolButton.vue'

defineProps<{ label: string, icon: Component, text?: boolean, active?: boolean, align?: 'start' | 'end' }>()
</script>

<template>
  <PopoverRoot>
    <PopoverTrigger as-child>
      <TimelineRecipeToolButton
        :label="label"
        class="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md px-2 text-sm text-muted-foreground outline-none hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring aria-expanded:bg-primary/10 aria-expanded:text-primary disabled:pointer-events-none disabled:opacity-50"
        :class="{ 'bg-primary/10 text-primary': active }"
      >
        <component :is="icon" class="size-4" aria-hidden="true" />
        <span v-if="text">{{ label }}</span>
      </TimelineRecipeToolButton>
    </PopoverTrigger>
    <TimelineRecipePopover class="@container/settings w-80 text-sm" :align="align ?? 'start'" :aria-label="label">
      <slot />
    </TimelineRecipePopover>
  </PopoverRoot>
</template>
