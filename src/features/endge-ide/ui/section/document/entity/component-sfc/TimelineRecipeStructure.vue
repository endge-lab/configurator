<script setup lang="ts">
import type { TimelineRecipeElement, TimelineRecipeLayout, TimelineRecipeNode, TimelineRecipeRect } from '@endge/core'
import { CornerDownRight, Eye } from 'lucide-vue-next'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import TimelineSelectField from './TimelineSelectField.vue'

const props = defineProps<{
  layout: TimelineRecipeLayout
  selection: string
  activeCondition: number
  emptyRoot?: string
}>()
const emit = defineEmits<{ select: [id: string, condition?: number] }>()
const { t } = useI18n()

interface StructureRow {
  id: string
  depth: number
  label: string
  rect?: TimelineRecipeRect
  options?: { value: string, label: string }[]
}

const rows = computed(() => {
  const { layout, backdrop, overlays, elements = [] } = props.layout
  const result: StructureRow[] = []
  const names = {
    rect: t('timelineEditor.recipes.primitive.rect'),
    circle: t('timelineEditor.recipes.primitive.circle'),
    diamond: t('timelineEditor.recipes.primitive.diamond'),
    triangle: t('timelineEditor.recipes.primitive.triangle'),
    icon: t('timelineEditor.recipes.primitive.icon'),
    text: t('timelineEditor.recipes.primitive.text'),
  }
  const pending = new Set(elements)

  function visitElement(element: TimelineRecipeElement, depth: number) {
    pending.delete(element)
    visit(element, depth, names[element.content?.type ?? element.shape])
  }

  function visit(node: TimelineRecipeNode, depth: number, label?: string) {
    if (node.type === 'split') {
      result.push({ id: node.id, depth, label: t('timelineEditor.recipes.splitAxis', { axis: node.axis.toUpperCase() }) })
      visit(node.first, depth + 1)
      visit(node.second, depth + 1)
      return
    }
    const kind = label ?? names[node.content?.type ?? 'rect']
    const id = node === backdrop ? '' : node.id
    const options = node.appearance?.rules?.map((rule, index) => ({
      value: String(index),
      label: rule.name || t('timelineEditor.recipes.conditionName', { index: index + 1 }),
    }))
    result.push({ id, depth, rect: node, options, label: id ? `${kind} · ${node.blockId || id}` : kind })
    for (const child of pending) {
      if (child.position.blockId === node.id) {
        visitElement(child, depth + 1)
      }
    }
  }

  if (backdrop) {
    visit(backdrop, 0, t('timelineEditor.recipes.layoutBackdrop'))
  }
  if (layout.id !== props.emptyRoot) {
    visit(layout, 0)
  }
  for (const layer of overlays ?? []) {
    visit(layer, 0, t('timelineEditor.recipes.overlayLabel'))
  }
  for (const element of pending) {
    visitElement(element, 0)
  }
  return result
})
</script>

<template>
  <ul class="mt-2 max-h-72 divide-y overflow-auto rounded-md border bg-background text-xs" :aria-label="t('timelineEditor.recipes.layoutStructure')">
    <li
      v-for="row in rows" :key="row.id" class="flex items-center gap-1 p-1"
      :class="{ 'bg-primary/5': selection === row.id }"
      :style="{ paddingInlineStart: `${4 + row.depth * 14}px` }"
    >
      <button
        type="button" class="flex h-7 min-w-0 flex-1 items-center gap-1 rounded px-1 hover:bg-accent"
        :class="{ 'font-medium text-primary': selection === row.id }"
        :title="row.label" :aria-pressed="selection === row.id" @click="emit('select', row.id)"
      >
        <CornerDownRight v-if="row.depth" class="size-3 shrink-0 text-muted-foreground" aria-hidden="true" />
        <span class="truncate">{{ row.label }}</span>
        <span v-if="row.rect?.content?.when" class="shrink-0 text-muted-foreground" :title="row.rect.content.when">
          <Eye class="size-3.5" :aria-label="t('timelineEditor.recipes.contentVisibilityRule')" />
        </span>
        <span v-if="row.rect && !row.options?.length && !row.rect.content?.when" class="ml-auto shrink-0 text-muted-foreground">
          {{ t('timelineEditor.recipes.noConditions') }}
        </span>
      </button>
      <TimelineSelectField
        v-if="row.options?.length"
        class="w-48 max-w-[55%] gap-1 px-2 text-xs data-[size=sm]:h-7 @md/settings:w-48"
        :label="`${t('timelineEditor.recipes.elementConditions')} · ${row.label}`"
        :model-value="selection === row.id && activeCondition >= 0 ? String(activeCondition) : ''"
        :empty-label="t('timelineEditor.recipes.baseAppearance')" :options="row.options"
        @update:open="$event && emit('select', row.id)"
        @update:model-value="value => emit('select', row.id, value === '' ? -1 : Number(value))"
      />
    </li>
  </ul>
</template>
