<script setup lang="ts">
import type { SharedModuleUsageReference } from '@/features/endge-ide/adapters/backend/ServiceBackendModulesHttp_Adapter'
import { Endge } from '@endge/core'
import { Loader2 } from 'lucide-vue-next'
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { toast } from 'vue-sonner'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { EndgeIDE } from '@/features/endge-ide/EndgeIDE'
import { useEndgeIDEContext } from '@/features/endge-ide/services/context/use-endge-ide-context'
import { buildModuleUsageTree } from '@/features/endge-ide/services/shared-modules/module-usage-tree'
import { loadWorkspaceModuleUsage, setModuleConnected } from '@/features/endge-ide/services/shared-modules/shared-module-actions'
import DocumentDependenciesPanel from '@/features/endge-ide/ui/components/document-dependencies/DocumentDependenciesPanel.vue'

// Отключение модуля только от текущего Workspace. Сохранённые ссылки (документы,
// настройки UI, ветки contextSwitch) блокируют действие до их замены. Backend
// проверяет права и ревизию; оставшиеся после прямого API ссылки покажет компилятор.
const props = defineProps<{ identity: string, name: string }>()
const emit = defineEmits<{ done: [] }>()
const open = defineModel<boolean>('open', { default: false })
const { t } = useI18n()
const context = useEndgeIDEContext()
const references = ref<SharedModuleUsageReference[]>([])
const loading = ref(false)
const working = ref(false)
const error = ref('')
const blocked = computed(() => loading.value || references.value.length > 0)
const workspace = computed(() => Endge.workspace.isLoaded ? Endge.workspace.current.identity : '')
// Та же модель ссылок, что у раздела «Использование» и панели «Где используется».
const usageTree = computed(() => buildModuleUsageTree({ identity: props.identity, name: props.name }, [{ workspace: workspace.value, displayName: workspace.value, connected: true, references: references.value }], [], true))

async function load(): Promise<void> {
  loading.value = true
  error.value = ''
  try {
    references.value = await loadWorkspaceModuleUsage(EndgeIDE.moduleCatalog.transport, props.identity)
  }
  catch (cause) {
    error.value = cause instanceof Error ? cause.message : String(cause)
  }
  finally {
    loading.value = false
  }
}
watch(open, value => value && void load(), { immediate: true })

async function disconnect(): Promise<void> {
  if (blocked.value || working.value) {
    return
  }
  working.value = true
  try {
    await setModuleConnected(EndgeIDE.moduleCatalog.transport, props.identity, false)
    await context.reloadCurrentContext()
    toast.success(t('sharedModules.disconnected', { name: props.name }))
    open.value = false
    emit('done')
  }
  catch (cause) {
    toast.error(t('sharedModules.actionFailed'), { description: cause instanceof Error ? cause.message : String(cause) })
  }
  finally {
    working.value = false
  }
}
</script>

<template>
  <Dialog v-model:open="open">
    <DialogContent class="max-w-2xl">
      <DialogHeader>
        <DialogTitle>{{ t('sharedModules.disconnectTitle', { name }) }}</DialogTitle>
        <DialogDescription>{{ t('sharedModules.disconnectHint') }}</DialogDescription>
      </DialogHeader>
      <p v-if="loading" class="flex items-center gap-2 text-sm text-muted-foreground" role="status">
        <Loader2 class="size-4 animate-spin" /> {{ t('sharedModules.checkingUsage') }}
      </p>
      <p v-else-if="error" class="text-sm text-destructive" role="alert">
        {{ error }}
      </p>
      <template v-else-if="references.length">
        <p class="text-sm font-medium text-destructive" role="alert" data-testid="disconnect-blocked">
          {{ t('sharedModules.disconnectBlocked', { count: references.length }) }}
        </p>
        <div class="max-h-72 overflow-auto rounded border">
          <DocumentDependenciesPanel :identity="identity" :display-name="name" :tree="usageTree" />
        </div>
      </template>
      <p v-else class="text-sm" role="status">
        {{ t('sharedModules.disconnectReady') }}
      </p>
      <DialogFooter>
        <Button variant="ghost" @click="open = false">
          {{ t('sharedModules.cancel') }}
        </Button>
        <Button variant="outline" :disabled="loading" @click="load">
          {{ t('sharedModules.recheck') }}
        </Button>
        <Button variant="destructive" :disabled="blocked || working" data-testid="disconnect-confirm" @click="disconnect">
          {{ t('sharedModules.disconnect') }}
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>
