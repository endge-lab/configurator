<script setup lang="ts">
import type { TimelineRecipeFill, TimelineRecipeRect, TimelineRecipeShape, TimelineRecipeStyleField } from '@endge/core'
import type { TimelineVisualFields } from './timeline-visual-field'
import { Radius } from 'lucide-vue-next'
import { PopoverRoot, PopoverTrigger } from 'reka-ui'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { Switch } from '@/components/ui/switch'
import { colorInputValue, timelineRecipeFillStyle } from './timeline-recipe-appearance'
import TimelineColorField from './TimelineColorField.vue'
import TimelineNumberField from './TimelineNumberField.vue'
import TimelineRecipeBooleanControl from './TimelineRecipeBooleanControl.vue'
import TimelineRecipeFillControls from './TimelineRecipeFillControls.vue'
import TimelineRecipePopover from './TimelineRecipePopover.vue'
import TimelineRecipeToolButton from './TimelineRecipeToolButton.vue'
import TimelineSegmented from './TimelineSegmented.vue'

const props = defineProps<{ block: TimelineRecipeRect, fields?: TimelineVisualFields<TimelineRecipeStyleField>, renderedFill?: TimelineRecipeFill, overlay?: boolean, shape?: TimelineRecipeShape }>()
const emit = defineEmits<{ update: [block: TimelineRecipeRect] }>()
const { t } = useI18n()
const showRadius = computed(() => !props.overlay && props.shape !== 'circle')
const borderOptions = computed(() => [
  { value: 'solid', label: t('timelineEditor.recipes.solidBorder') },
  { value: 'dashed', label: t('timelineEditor.recipes.dashedBorder') },
] as const)

function updateFill(fill: TimelineRecipeFill) {
  const previous = props.block.fill
  const keepTextures = typeof previous !== 'string' && typeof fill !== 'string' && previous.type === fill.type
  const appearance = !keepTextures && props.block.appearance?.textures
    ? { ...props.block.appearance, textures: undefined }
    : props.block.appearance
  emit('update', { ...props.block, fill, appearance, ...(typeof fill === 'string' ? {} : { opacity: undefined, radius: undefined }) })
}

function setBorder(visible: boolean) {
  emit('update', {
    ...props.block,
    border: visible ? { color: '#ffffff', width: 1, style: 'solid' } : undefined,
  })
}

function updateBorder(input: string | number | null, key: 'color' | 'width' | 'style') {
  if (props.block.border && input !== null && input !== '') {
    emit('update', {
      ...props.block,
      border: { ...props.block.border, [key]: key === 'width' ? Math.min(16, Math.max(1, Number(input))) : input },
    })
  }
}

function updateRadius(value: number | null) {
  if (value !== null) {
    emit('update', { ...props.block, radius: Math.max(0, value) })
  }
}
</script>

<template>
  <PopoverRoot>
    <PopoverTrigger as-child>
      <TimelineRecipeToolButton :label="$t('timelineEditor.recipes.appearance')">
        <span class="size-4 rounded-sm border border-foreground/25" :style="timelineRecipeFillStyle(renderedFill ?? block.fill)" />
      </TimelineRecipeToolButton>
    </PopoverTrigger>
    <TimelineRecipePopover class="w-[21rem]" @open-auto-focus.prevent>
      <TimelineRecipeFillControls
        :fill="block.fill" :fields="fields" :rendered-fill="renderedFill" :opacity="block.opacity" :show-opacity="!overlay"
        @fill="updateFill" @opacity="emit('update', { ...block, opacity: $event })"
      >
        <template #solid-extra>
          <div v-if="showRadius" class="flex shrink-0 items-center gap-1.5 border-l border-border/70 pl-1.5">
            <Radius class="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
            <TimelineNumberField :binding="fields?.('radius')" unit="px" min="0" :label="$t('timelineEditor.recipes.cornerRadius')" :model-value="block.radius ?? 0" class="w-[4.25rem]" @commit="updateRadius" />
          </div>
        </template>
      </TimelineRecipeFillControls>

      <div class="grid min-w-0 gap-1.5 border-t border-border/70 pt-2">
        <div class="flex items-center justify-between gap-2">
          <span class="text-xs font-semibold">{{ $t('timelineEditor.recipes.border') }}</span>
          <TimelineRecipeBooleanControl
            v-slot="{ checked, activate, expanded }" :label="$t('timelineEditor.recipes.border')"
            :value="Boolean(block.border)" :binding="fields?.('borderVisible')" @change="setBorder"
          >
            <Switch :checked="checked" :aria-label="$t('timelineEditor.recipes.border')" :aria-expanded="expanded" @update:checked="activate" />
          </TimelineRecipeBooleanControl>
        </div>
        <div v-if="block.border" class="flex min-w-0 flex-wrap items-center gap-1.5">
          <TimelineColorField :binding="fields?.('borderColor')" :model-value="colorInputValue(block.border.color, '#ffffff')" :swatch="block.border.color" :label="$t('timelineEditor.recipes.borderColor')" class="min-w-24 flex-1" @change="updateBorder($event, 'color')" />
          <TimelineNumberField :binding="fields?.('borderWidth')" unit="px" min="1" max="16" :label="$t('timelineEditor.recipes.borderWidth')" :model-value="block.border.width" class="w-[4.25rem] shrink-0" @commit="updateBorder($event, 'width')" />
          <TimelineSegmented icon-only :model-value="block.border.style" :options="borderOptions" :label="$t('timelineEditor.recipes.borderStyle')" @update:model-value="updateBorder($event, 'style')">
            <template #icon="{ option }">
              <span class="w-3.5 border-t border-current" :class="{ 'border-dashed': option.value === 'dashed' }" aria-hidden="true" />
            </template>
          </TimelineSegmented>
        </div>
      </div>
    </TimelineRecipePopover>
  </PopoverRoot>
</template>
