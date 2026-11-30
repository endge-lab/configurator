<script setup lang="ts">
import { Pause } from 'lucide-vue-next'
</script>

<template>
  <Pause
    class="timeline-recipe-paused ml-auto size-3.5 shrink-0 text-muted-foreground" role="img"
    :aria-label="$t('timelineEditor.settingsUi.paused')" :data-tooltip="$t('timelineEditor.settingsUi.paused')"
  />
</template>
