<script setup lang="ts">
import type { TimelineRecipeShape } from '@endge/core'
import { useSessionStorage } from '@vueuse/core'
import { Circle, Diamond, Smile, Square, Triangle, Type } from 'lucide-vue-next'
import { PopoverRoot, PopoverTrigger } from 'reka-ui'
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import TimelineRecipePopover from './TimelineRecipePopover.vue'
import TimelineRecipeToolButton from './TimelineRecipeToolButton.vue'

const emit = defineEmits<{ choose: [type: TimelineRecipeShape | 'icon' | 'text', keepToolFocus?: boolean] }>()
const { t } = useI18n()
const open = ref(false)
const lastShape = useSessionStorage<TimelineRecipeShape>('endge:configurator:timeline-recipe-shape', 'rect')
const shapes = computed(() => [
  { type: 'rect', icon: Square, title: t('timelineEditor.recipes.primitive.rect') },
  { type: 'circle', icon: Circle, title: t('timelineEditor.recipes.primitive.circle') },
  { type: 'diamond', icon: Diamond, title: t('timelineEditor.recipes.primitive.diamond') },
  { type: 'triangle', icon: Triangle, title: t('timelineEditor.recipes.primitive.triangle') },
] as const)
const activeShape = computed(() => shapes.value.find(shape => shape.type === lastShape.value) ?? shapes.value[0])

function chooseShape(type: TimelineRecipeShape): void {
  lastShape.value = type
  emit('choose', type, true)
}
</script>

<template>
  <div class="flex gap-0.5" role="group" :aria-label="$t('timelineEditor.recipes.addTaskPrimitive')">
    <PopoverRoot v-model:open="open">
      <PopoverTrigger as-child>
        <TimelineRecipeToolButton :label="$t('timelineEditor.recipes.shapeMenu', { shape: activeShape.title })">
          <component :is="activeShape.icon" class="size-4" aria-hidden="true" />
        </TimelineRecipeToolButton>
      </PopoverTrigger>
      <TimelineRecipePopover side="top" :side-flip="false" class="gap-0.5 p-1">
        <button
          v-for="{ type, icon, title } in shapes" :key="type" type="button"
          :aria-label="title" :aria-pressed="type === activeShape.type"
          class="grid size-8 place-items-center rounded-md outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring aria-pressed:bg-primary/10 aria-pressed:text-primary"
          @click="chooseShape(type)"
        >
          <component :is="icon" class="size-4" aria-hidden="true" />
        </button>
      </TimelineRecipePopover>
    </PopoverRoot>
    <TimelineRecipeToolButton :label="$t('timelineEditor.recipes.primitive.icon')" @click="emit('choose', 'icon')">
      <Smile class="size-4" aria-hidden="true" />
    </TimelineRecipeToolButton>
    <TimelineRecipeToolButton :label="$t('timelineEditor.recipes.primitive.text')" @click="emit('choose', 'text')">
      <Type class="size-4" aria-hidden="true" />
    </TimelineRecipeToolButton>
    <slot name="after-text" />
  </div>
</template>
