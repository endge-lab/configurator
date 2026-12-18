<script setup lang="ts">
import type { EndgeJSONValue } from '@endge/core'
import { ArrowDown, ArrowUp, GripVertical } from 'lucide-vue-next'
import { computed, ref } from 'vue'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'

interface Option {
  value: string | number | boolean
  label: string
}

const props = defineProps<{
  modelValue: readonly EndgeJSONValue[]
  options: readonly Option[]
  disabled?: boolean
}>()
const emit = defineEmits<{ 'update:modelValue': [values: Option['value'][]] }>()

const selected = computed(() => {
  const optionsByValue = new Map<EndgeJSONValue, Option>(props.options.map(option => [option.value, option]))
  return [...new Set(props.modelValue)].flatMap((value) => {
    const option = optionsByValue.get(value)
    return option ? [option.value] : []
  })
})
const rows = computed(() => {
  const order = new Map(selected.value.map((value, index) => [value, index]))
  const end = selected.value.length
  return props.options.map(option => ({ ...option, index: order.get(option.value) }))
    .sort((a, b) => (a.index ?? end) - (b.index ?? end))
})
const dragged = ref<number>()
const target = ref<number>()

function toggle(value: Option['value'], enabled: boolean): void {
  const values = selected.value.filter(item => item !== value)
  emit('update:modelValue', enabled ? [...values, value] : values)
}

function move(from: number, to: number): void {
  if (props.disabled || from === to || to < 0 || to >= selected.value.length) {
    return
  }
  const values = [...selected.value]
  const [value] = values.splice(from, 1)
  if (value !== undefined) {
    values.splice(to, 0, value)
    emit('update:modelValue', values)
  }
}

function start(event: DragEvent, index: number): void {
  dragged.value = index
  if (event.dataTransfer) {
    event.dataTransfer.effectAllowed = 'move'
    event.dataTransfer.setData('text/plain', String(index))
  }
}

function over(event: DragEvent, index: number | undefined): void {
  if (dragged.value === undefined || index === undefined || props.disabled) {
    return
  }
  event.preventDefault()
  target.value = index
}

function finish(): void {
  dragged.value = undefined
  target.value = undefined
}

function drop(event: DragEvent, index: number | undefined): void {
  if (dragged.value !== undefined && index !== undefined) {
    event.preventDefault()
    move(dragged.value, index)
  }
  finish()
}
</script>

<template>
  <ul class="divide-y rounded-md border">
    <li
      v-for="row in rows"
      :key="String(row.value)"
      class="flex min-w-0 items-center gap-2 px-2 py-1"
      :class="{ 'bg-muted': target !== undefined && target === row.index && target !== dragged }"
      @dragover="over($event, row.index)"
      @drop="drop($event, row.index)"
    >
      <label class="flex min-w-0 flex-1 items-center gap-2 py-1 text-sm">
        <Checkbox
          :model-value="row.index !== undefined"
          :disabled="disabled"
          @update:model-value="toggle(row.value, $event === true)"
        />
        {{ row.label }}
      </label>
      <div v-if="row.index !== undefined && selected.length > 1" class="flex items-center">
        <Button
          type="button" variant="ghost" size="icon" class="size-7 cursor-grab text-muted-foreground active:cursor-grabbing"
          :disabled="disabled" :draggable="!disabled"
          :aria-label="$t('configurationEditor.reorderOption', { label: row.label })"
          aria-keyshortcuts="ArrowUp ArrowDown"
          @dragstart.stop="start($event, row.index)" @dragend="finish"
          @keydown.up.prevent="move(row.index, row.index - 1)"
          @keydown.down.prevent="move(row.index, row.index + 1)"
        >
          <GripVertical class="size-4" aria-hidden="true" />
        </Button>
        <Button
          type="button" variant="ghost" size="icon" class="size-7"
          :disabled="disabled || row.index === 0"
          :aria-label="$t('configurationEditor.moveOptionUp', { label: row.label })"
          @click="move(row.index, row.index - 1)"
        >
          <ArrowUp class="size-3.5" aria-hidden="true" />
        </Button>
        <Button
          type="button" variant="ghost" size="icon" class="size-7"
          :disabled="disabled || row.index === selected.length - 1"
          :aria-label="$t('configurationEditor.moveOptionDown', { label: row.label })"
          @click="move(row.index, row.index + 1)"
        >
          <ArrowDown class="size-3.5" aria-hidden="true" />
        </Button>
      </div>
    </li>
  </ul>
</template>
