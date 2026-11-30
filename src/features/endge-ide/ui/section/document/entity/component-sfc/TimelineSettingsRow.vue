<script setup lang="ts">
import { computed } from 'vue'

import { useTimelinePresetOwner } from './timeline-preset-settings'

const props = defineProps<{
  label: string
  for?: string
  hint?: string
  /** Wide controls (expressions, lists) take the full row under the label. */
  stacked?: boolean
  alignLabelTop?: boolean
  /** The value comes from the preset and is not overridden here. */
  inherited?: boolean
  presetOwner?: string
  presetPath?: string
}>()
const owner = useTimelinePresetOwner()
const presetName = computed(() => props.presetOwner ?? (props.presetPath ? owner(props.presetPath) : undefined))
</script>

<template>
  <div
    class="timeline-settings-row grid min-w-0 gap-x-4 gap-y-1.5 py-1"
    :class="stacked ? 'grid-cols-1' : '@md/settings:grid-cols-[minmax(9rem,2fr)_minmax(0,3fr)] @md/settings:items-center'"
  >
    <div
      class="flex min-h-7 min-w-0 items-center gap-1.5"
      :class="{ '@md/settings:min-h-9 @md/settings:self-start': alignLabelTop && !stacked }"
    >
      <label :for="$props.for" class="min-w-0 text-sm font-medium text-foreground">
        {{ label }}
        <span v-if="presetName" class="block text-xs font-normal text-muted-foreground">{{ $t('timelineEditor.presets.managed', { name: presetName }) }}</span>
        <span v-if="hint" class="mt-0.5 block text-xs font-normal leading-4 text-muted-foreground dark:text-foreground/90">{{ hint }}</span>
      </label>
      <slot name="label-end" />
      <span
        v-if="inherited"
        class="size-1.5 shrink-0 rounded-full bg-primary/50"
        :data-tooltip="$t('timelineEditor.settingsUi.inheritedValue')"
        :aria-label="$t('timelineEditor.settingsUi.inheritedValue')"
        role="img"
      />
    </div>
    <fieldset
      :disabled="Boolean(presetName)" class="m-0 flex min-w-0 items-center gap-2 border-0 p-0"
      :class="{ '@md/settings:justify-end': !stacked }"
    >
      <slot />
    </fieldset>
  </div>
</template>
