<script setup lang="ts">
import { Endge } from '@endge/core'
import { useCurrentTimezone } from '@endge/ui-vue'
import { ChevronsUpDown, Clock3 } from 'lucide-vue-next'
import { computed, onScopeDispose, ref } from 'vue'
import { toast } from 'vue-sonner'

import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'

const props = defineProps<{ readonly?: boolean, value?: string | null }>()
const readOnly = computed(() => props.readonly === true)
const pending = ref(false)

const { current, setCurrent } = useCurrentTimezone()
// Набор зон может измениться без переключения активной зоны.
const revision = ref(0)
function refreshTimezones() {
  revision.value += 1
}
onScopeDispose(Endge.workspace.subscribe(refreshTimezones))
onScopeDispose(Endge.configuration.subscribe(refreshTimezones))
onScopeDispose(Endge.context.subscribe(refreshTimezones))

const availableTimezones = computed(() => {
  void revision.value
  return Endge.workspace.isLoaded ? Endge.context.availableTimezones : []
})
const currentTimezone = computed(() => props.value === undefined ? current.value : props.value ?? '')
const currentLabel = computed(() => {
  const identity = currentTimezone.value
  return availableTimezones.value.find(zone => zone.identity === identity)?.displayName ?? identity
})

// Изменяет временную зону только в интерактивном представлении.
async function select(timezone: string): Promise<void> {
  if (readOnly.value || pending.value) {
    return
  }
  pending.value = true
  try {
    await setCurrent(timezone)
  }
  catch (error) {
    toast.error('Не удалось изменить контекст', { description: error instanceof Error ? error.message : String(error) })
  }
  finally {
    pending.value = false
  }
}
</script>

<template>
  <Button v-if="readOnly" as="span" variant="ghost" size="sm" class="pointer-events-none gap-2 px-2">
    <Clock3 class="size-4" />
    <span>{{ currentLabel || '—' }}</span>
  </Button>
  <DropdownMenu v-else :modal="false">
    <DropdownMenuTrigger as-child :disabled="pending">
      <Button variant="ghost" size="sm" class="gap-2 px-2">
        <Clock3 class="size-4 text-muted-foreground" />
        <span class="font-medium">{{ currentLabel }}</span>
        <ChevronsUpDown class="size-4 text-muted-foreground" />
      </Button>
    </DropdownMenuTrigger>
    <DropdownMenuContent class="w-52" align="end" side="top" :side-offset="4">
      <DropdownMenuItem
        v-for="timezone in availableTimezones"
        :key="timezone.identity"
        :class="{ 'bg-accent': currentTimezone === timezone.identity }"
        @select="select(timezone.identity)"
      >
        {{ timezone.displayName || timezone.identity }}
      </DropdownMenuItem>
    </DropdownMenuContent>
  </DropdownMenu>
</template>
