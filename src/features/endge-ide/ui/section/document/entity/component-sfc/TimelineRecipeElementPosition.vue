<script setup lang="ts">
import type { TimelineRecipeEdge, TimelineRecipeElement, TimelineRecipeElementX } from '@endge/core'
import type { TimelineVisualFields } from './timeline-visual-field'
import { Check, Crosshair, ListTree, Move, Scaling, Workflow } from 'lucide-vue-next'
import { PopoverClose, PopoverRoot, PopoverTrigger } from 'reka-ui'
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import TimelineNumberField from './TimelineNumberField.vue'
import TimelineRecipeCoordinateField from './TimelineRecipeCoordinateField.vue'
import TimelineRecipePopover from './TimelineRecipePopover.vue'
import TimelineRecipeToolButton from './TimelineRecipeToolButton.vue'

const props = defineProps<{
  element: TimelineRecipeElement
  instants: string[]
  bindings: Readonly<Record<string, unknown>>
  fields?: TimelineVisualFields<'layerWidth' | 'layerHeight'>
  hasParent: boolean
  inFlow: boolean
  placing: boolean
  timeEdges?: Readonly<Record<TimelineRecipeEdge, boolean>>
  missingTimePosition?: boolean
  surface?: 'tooltip' | 'cell'
  sizeOnly?: boolean
  disabled?: boolean
}>()
const emit = defineEmits<{
  position: [value: TimelineRecipeElement['position']]
  mode: [value: 'flow' | 'free']
}>()
const { t } = useI18n()
const coordinatesOpen = ref(false)
const automaticWidth = computed(() => props.inFlow && !props.sizeOnly && props.element.position.flowFill)
const widthLabel = computed(() => props.element.shape === 'circle'
  ? t('timelineEditor.recipes.primitiveDiameter')
  : t('timelineEditor.recipes.primitiveWidth'))

const placementOptions = computed(() => [
  {
    value: 'flow',
    icon: Workflow,
    label: t('timelineEditor.recipes.inFlow'),
    description: t('timelineEditor.recipes.inFlowDescription'),
  },
  {
    value: 'free',
    icon: Move,
    label: t('timelineEditor.recipes.freePosition'),
    description: t('timelineEditor.recipes.freePositionDescription'),
  },
] as const)
const placementMode = computed(() => props.inFlow ? 'flow' : 'free')

function selectPlacement(mode: 'flow' | 'free') {
  if (mode !== placementMode.value) {
    coordinatesOpen.value = false
    emit('mode', mode)
  }
}

function setCoordinate(axis: 'x' | 'y', coordinate: TimelineRecipeElementX) {
  const position = props.element.position
  if (axis === 'x') {
    emit('position', { ...position, x: coordinate })
  }
  else if (coordinate.mode === 'px' || coordinate.mode === 'ratio') {
    emit('position', { ...position, y: coordinate })
  }
}

function setSize(key: 'width' | 'height', value: number | null) {
  if (value !== null && value > 0) {
    emit('position', { ...props.element.position, [key]: value, ...(key === 'width' && { flowFill: undefined }) })
  }
}
</script>

<template>
  <div role="group" :aria-label="$t('timelineEditor.recipes.blockPosition')">
    <slot name="binding" />
    <template v-if="!placing">
      <PopoverRoot v-if="hasParent && !sizeOnly">
        <PopoverTrigger as-child>
          <TimelineRecipeToolButton
            :label="$t('timelineEditor.recipes.placementMode')" :disabled="disabled"
            class="text-muted-foreground aria-expanded:bg-primary/10 aria-expanded:text-primary"
          >
            <ListTree class="size-4" aria-hidden="true" />
          </TimelineRecipeToolButton>
        </PopoverTrigger>
        <TimelineRecipePopover :aria-label="$t('timelineEditor.recipes.placementMode')" class="gap-0.5 p-1">
          <PopoverClose
            v-for="{ value, icon, label, description } in placementOptions" :key="value" type="button" :aria-pressed="placementMode === value"
            class="flex min-h-8 items-center gap-2 rounded-md px-2 py-1 text-left text-xs outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring aria-pressed:bg-primary/10"
            @click="selectPlacement(value)"
          >
            <component :is="icon" class="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            <span class="shrink-0 font-medium">{{ label }}</span>
            <span class="ml-auto pl-2 text-muted-foreground">{{ description }}</span>
            <Check class="size-3.5 shrink-0 text-primary" :class="{ invisible: placementMode !== value }" aria-hidden="true" />
          </PopoverClose>
        </TimelineRecipePopover>
      </PopoverRoot>
      <PopoverRoot v-if="!inFlow && !sizeOnly" :open="coordinatesOpen && !disabled" @update:open="coordinatesOpen = $event">
        <PopoverTrigger as-child>
          <TimelineRecipeToolButton
            :label="$t('timelineEditor.recipes.blockPosition')" :disabled="disabled"
            class="text-muted-foreground aria-expanded:bg-primary/10 aria-expanded:text-primary"
          >
            <Crosshair class="size-4" aria-hidden="true" />
          </TimelineRecipeToolButton>
        </PopoverTrigger>
        <TimelineRecipePopover :aria-label="$t('timelineEditor.recipes.blockPosition')" class="w-[20rem] gap-2.5">
          <div class="grid gap-0.5">
            <span class="text-xs font-semibold">{{ $t('timelineEditor.recipes.blockPosition') }}</span>
            <span class="text-xs text-muted-foreground">
              {{ hasParent
                ? $t('timelineEditor.recipes.positionBinding.relative')
                : surface === 'cell'
                  ? $t('timelineEditor.recipes.coordinateCell')
                  : surface === 'tooltip' ? $t('timelineEditor.recipes.coordinateTooltip') : $t('timelineEditor.recipes.coordinateTask') }}
            </span>
          </div>
          <TimelineRecipeCoordinateField
            axis="X" :coordinate="element.position.x" :instants="instants" :bindings="bindings" :time-edges="timeEdges" :relative="hasParent"
            @coordinate="setCoordinate('x', $event)"
          />
          <TimelineRecipeCoordinateField
            axis="Y" :coordinate="element.position.y" :instants="instants" :bindings="bindings" class="border-t border-border/70 pt-2"
            @coordinate="setCoordinate('y', $event)"
          />
          <p v-if="missingTimePosition" class="text-xs text-destructive">
            {{ $t('timelineEditor.recipes.coordinateUnavailable') }}
          </p>
        </TimelineRecipePopover>
      </PopoverRoot>
      <PopoverRoot>
        <PopoverTrigger as-child>
          <TimelineRecipeToolButton :label="$t('timelineEditor.recipes.blockSize')" :disabled="disabled" class="text-muted-foreground aria-expanded:bg-primary/10 aria-expanded:text-primary">
            <Scaling class="size-4" aria-hidden="true" />
          </TimelineRecipeToolButton>
        </PopoverTrigger>
        <TimelineRecipePopover :aria-label="$t('timelineEditor.recipes.blockSize')" class="w-64">
          <span class="text-xs font-semibold">{{ $t('timelineEditor.recipes.blockSize') }}</span>
          <div class="grid gap-2" :class="{ 'grid-cols-2': element.shape !== 'circle' }">
            <div class="grid min-w-0 gap-1">
              <span class="text-xs text-muted-foreground">{{ widthLabel }}</span>
              <TimelineNumberField
                :label="widthLabel" :binding="fields?.('layerWidth')" :model-value="automaticWidth ? undefined : element.position.width"
                :placeholder="automaticWidth ? $t('timelineEditor.recipes.automaticWidth') : undefined"
                min="1" unit="px" @commit="setSize('width', $event)"
              />
            </div>
            <div v-if="element.shape !== 'circle'" class="grid min-w-0 gap-1">
              <span class="text-xs text-muted-foreground">{{ $t('timelineEditor.recipes.primitiveHeight') }}</span>
              <TimelineNumberField
                :label="$t('timelineEditor.recipes.primitiveHeight')" :binding="fields?.('layerHeight')" :model-value="element.position.height" min="1" unit="px"
                @commit="setSize('height', $event)"
              />
            </div>
          </div>
        </TimelineRecipePopover>
      </PopoverRoot>
    </template>
  </div>
</template>
