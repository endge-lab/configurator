<script setup lang="ts">
import type { CatalogModule, SharedModuleState } from '@/features/endge-ide/adapters/backend/ServiceBackendModulesHttp_Adapter'
import type { TransferPlan } from '@/features/endge-ide/services/shared-modules/shared-module-actions'
import { Loader2 } from 'lucide-vue-next'
import { computed, ref, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { toast } from 'vue-sonner'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { EndgeIDE } from '@/features/endge-ide/EndgeIDE'
import { useEndgeIDEContext } from '@/features/endge-ide/services/context/use-endge-ide-context'
import { buildTransferPlan, currentWorkspaceIdentity, transferRequest } from '@/features/endge-ide/services/shared-modules/shared-module-actions'

// «Вынести в модуль»: один план для перетаскивания и контекстного действия.
// План строится по графу ссылок Core, проверяется Backend (dry run) и
// применяется одной транзакцией без промежуточного состояния.
const props = defineProps<{ documents: readonly { collection: string, identity: string }[], module?: string }>()
const open = defineModel<boolean>('open', { default: false })
const { t } = useI18n()
const context = useEndgeIDEContext()
const transport = EndgeIDE.moduleCatalog.transport
const modules = ref<CatalogModule[]>([])
const selectedModule = ref('')
const targetFolder = ref('')
const exported = ref(true)
const state = shallowRef<SharedModuleState>()
const plan = shallowRef<TransferPlan>()
const serverError = ref('')
const checking = ref(false)
const applying = ref(false)
const requestId = ref(crypto.randomUUID())
const ARROW = '→'
const BACK_ARROW = '←'

watch(open, async (value) => {
  if (!value) {
    return
  }
  requestId.value = crypto.randomUUID()
  serverError.value = ''
  modules.value = (await transport.list().catch(() => [])) as CatalogModule[]
  selectedModule.value = props.module ?? modules.value[0]?.identity ?? ''
}, { immediate: true })

watch([selectedModule, open], async ([module]) => {
  plan.value = undefined
  state.value = undefined
  if (!module || !open.value) {
    return
  }
  try {
    state.value = await transport.state(module)
    plan.value = buildTransferPlan(module, props.documents)
    await check()
  }
  catch (cause) {
    serverError.value = cause instanceof Error ? cause.message : String(cause)
  }
})

const blocked = computed(() => !plan.value || !state.value || plan.value.conflicts.length > 0 || plan.value.requiredDependencies.length > 0 || !!serverError.value)

async function check(): Promise<void> {
  if (!plan.value || !state.value) {
    return
  }
  checking.value = true
  serverError.value = ''
  try {
    await transport.transfer(currentWorkspaceIdentity(), selectedModule.value, transferRequest(plan.value, state.value.changeSequence, { targetFolder: targetFolder.value || undefined, exported: exported.value, requestId: requestId.value }), true)
  }
  catch (cause) {
    serverError.value = cause instanceof Error ? cause.message : String(cause)
  }
  finally {
    checking.value = false
  }
}

async function apply(): Promise<void> {
  if (blocked.value || !plan.value || !state.value) {
    return
  }
  applying.value = true
  try {
    const result = await transport.transfer(currentWorkspaceIdentity(), selectedModule.value, transferRequest(plan.value, state.value.changeSequence, { targetFolder: targetFolder.value || undefined, exported: exported.value, requestId: requestId.value }), false)
    await context.reloadCurrentContext()
    toast.success(t('sharedModules.transferDone', { count: result.moved.length, module: selectedModule.value }))
    open.value = false
  }
  catch (cause) {
    // Повтор с тем же requestId безопасен: Backend вернёт сохранённый результат.
    serverError.value = cause instanceof Error ? cause.message : String(cause)
  }
  finally {
    applying.value = false
  }
}
</script>

<template>
  <Dialog v-model:open="open">
    <DialogContent class="max-w-2xl" data-testid="module-transfer-dialog">
      <DialogHeader>
        <DialogTitle>{{ t('sharedModules.transferTitle') }}</DialogTitle>
        <DialogDescription>{{ t('sharedModules.transferHint') }}</DialogDescription>
      </DialogHeader>
      <div class="grid gap-2 sm:grid-cols-2">
        <label class="grid gap-1 text-sm">{{ t('sharedModules.targetModule') }}
          <select v-model="selectedModule" class="h-9 rounded-md border bg-background px-2" data-testid="transfer-module">
            <option v-for="candidate in modules" :key="candidate.identity" :value="candidate.identity">{{ candidate.name }} ({{ candidate.identity }})</option>
          </select>
        </label>
        <label class="grid gap-1 text-sm">{{ t('sharedModules.targetFolder') }}
          <select v-model="targetFolder" class="h-9 rounded-md border bg-background px-2" @change="check">
            <option value="">{{ t('sharedModules.moduleRoot') }}</option>
            <option v-for="folder in state?.folders ?? []" :key="folder.identity" :value="folder.identity">{{ folder.displayName }}</option>
          </select>
        </label>
        <label class="flex items-center gap-2 text-sm"><input v-model="exported" type="checkbox" @change="check"> {{ t('sharedModules.exportMoved') }}</label>
      </div>
      <section v-if="plan" class="max-h-80 space-y-2 overflow-auto text-sm">
        <div>
          <h3 class="font-medium">
            {{ t('sharedModules.planDocuments') }}
          </h3>
          <ul>
            <li v-for="item in plan.documents" :key="`${item.collection}:${item.identity}`">
              <code>{{ item.collection }}</code> {{ item.displayName }} {{ ARROW }} <code>{{ selectedModule }}:{{ item.identity }}</code>
            </li>
          </ul>
        </div>
        <div v-if="plan.rewrites.length">
          <h3 class="font-medium">
            {{ t('sharedModules.planRewrites') }}
          </h3>
          <ul>
            <li v-for="item in plan.rewrites" :key="`${item.collection}:${item.identity}`">
              {{ item.displayName }} <span class="text-muted-foreground">({{ t('sharedModules.referenceCount', { count: item.references }) }})</span>
            </li>
          </ul>
        </div>
        <div v-if="plan.requiredDependencies.length" role="alert">
          <h3 class="font-medium text-destructive">
            {{ t('sharedModules.planRequired') }}
          </h3>
          <ul>
            <li v-for="item in plan.requiredDependencies" :key="`${item.from}->${item.collection}:${item.identity}`">
              <code>{{ item.collection }}:{{ item.identity }}</code> {{ BACK_ARROW }} {{ item.from }}
            </li>
          </ul>
        </div>
        <div v-if="plan.workspaceBound.length">
          <h3 class="font-medium">
            {{ t('sharedModules.planWorkspaceBound') }}
          </h3>
          <ul>
            <li v-for="item in plan.workspaceBound" :key="`${item.from}->${item.collection}:${item.identity}`">
              <code>{{ item.collection }}:{{ item.identity }}</code>
            </li>
          </ul>
        </div>
        <ul v-if="plan.conflicts.length" class="text-destructive" role="alert">
          <li v-for="conflict in plan.conflicts" :key="conflict">
            {{ conflict }}
          </li>
        </ul>
      </section>
      <p v-if="checking" class="flex items-center gap-2 text-sm text-muted-foreground" role="status">
        <Loader2 class="size-4 animate-spin" /> {{ t('sharedModules.checkingPlan') }}
      </p>
      <p v-if="serverError" class="text-sm text-destructive" role="alert" data-testid="transfer-error">
        {{ serverError }}
      </p>
      <DialogFooter>
        <Button variant="ghost" @click="open = false">
          {{ t('sharedModules.cancel') }}
        </Button>
        <Button :disabled="blocked || checking || applying" data-testid="transfer-confirm" @click="apply">
          {{ t('sharedModules.transferConfirm') }}
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>
