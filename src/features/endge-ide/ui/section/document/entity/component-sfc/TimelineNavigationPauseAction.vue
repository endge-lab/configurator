<script setup lang="ts">
import { Pause, Play } from 'lucide-vue-next'
import { ContextMenuItem } from 'reka-ui'

defineProps<{ paused?: boolean }>()
const emit = defineEmits<{ change: [paused: boolean] }>()
</script>

<template>
  <ContextMenuItem
    class="flex cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-none data-[highlighted]:bg-accent"
    @select="emit('change', !paused)"
  >
    <component :is="paused ? Play : Pause" class="size-4" aria-hidden="true" />
    {{ paused ? $t('timelineEditor.presets.resume') : $t('timelineEditor.presets.pause') }}
  </ContextMenuItem>
</template>
