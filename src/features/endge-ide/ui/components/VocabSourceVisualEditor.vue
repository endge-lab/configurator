<script setup lang="ts">
import type {
  VocabProviderAuth,
  VocabProviderBaseUrl,
  VocabSourceDocument,
  VocabSourcePatchOperation,
} from '@endge/core'

import type { VocabFormProviderKind } from '@/features/endge-ide/services/vocab-source-form/vocab-source-form'

import { Endge, readVocabItemsOutputForm } from '@endge/core'
import { BookOpenText, Database, FileCode2, HardDrive, Rows3, Server } from 'lucide-vue-next'
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { toast } from 'vue-sonner'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { applyVocabSourcePatches, normalizeVocabAuth, providerKindOperations } from '@/features/endge-ide/services/vocab-source-form/vocab-source-form'
import { SearchableSelect } from '@/features/endge-ide/ui/components/searchable-select'

type ProviderKind = VocabFormProviderKind
type UrlMode = 'string' | 'env'

const props = defineProps<{
  source: string
  identity: string
}>()

const emit = defineEmits<{
  (event: 'update:source', source: string): void
  (event: 'openSource', offset: number): void
}>()

const { t } = useI18n()

// Форма читает только текущий Source; derived model не хранится как отдельный источник правды.
const parsed = computed(() => Endge.source.parse<VocabSourceDocument>('vocab', props.source))
const document = computed(() => parsed.value.ok ? parsed.value.document ?? null : null)
const firstError = computed(() => {
  const diagnostics = (parsed.value.diagnostics ?? []) as Array<{ severity?: string, message?: string, start?: number }>
  return diagnostics.find(item => item.severity === 'error') ?? null
})
const provider = computed(() => document.value?.provider ?? null)
const providerKind = computed<ProviderKind>(() => provider.value?.kind ?? 'none')
const providerUrl = computed<VocabProviderBaseUrl>(() => {
  const current = provider.value
  return current?.kind === 'rest' ? current.endpoint : current?.baseUrl ?? ''
})
const providerAuth = computed<VocabProviderAuth>(() => normalizeVocabAuth(provider.value?.auth))
const itemsForm = computed(() => readVocabItemsOutputForm(document.value))
const cacheEnabled = computed(() => document.value?.cache?.storage === 'indexeddb')
const providerKindLabel = computed(() => {
  switch (providerKind.value) {
    case 'rest':
      return t('vocabEditor.kind.rest')
    case 'payload':
      return t('vocabEditor.kind.payload')
    default:
      return t('vocabEditor.kind.none')
  }
})

const variableOptions = computed(() => Endge.workspace.variables.getAll()
  .map(variable => String(variable.name ?? '').trim())
  .filter(Boolean)
  .map(name => ({ value: name, label: name })))
const authProfileOptions = computed(() => Endge.domain.getAuthProfiles()
  .filter(profile => Boolean(profile.identity?.trim()))
  .map(profile => ({ value: profile.identity, label: profile.displayName || profile.name || profile.identity })))

// Черновики текстовых полей фиксируются по blur/Enter, чтобы промежуточный ввод не ломал Source.
const urlDraft = ref('')
const pathDraft = ref('')
const collectionDraft = ref('')
const itemsPathDraft = ref('')

watch([provider, itemsForm], () => resetDrafts(), { immediate: true })

function resetDrafts(): void {
  const url = providerUrl.value
  urlDraft.value = typeof url === 'string' ? url : url.name
  pathDraft.value = provider.value?.kind === 'rest' ? provider.value.path : ''
  collectionDraft.value = provider.value?.kind === 'payload' ? provider.value.collection : ''
  itemsPathDraft.value = itemsForm.value.kind === 'simple' ? itemsForm.value.path ?? '' : ''
}

const urlMode = computed<UrlMode>(() => typeof providerUrl.value === 'string' ? 'string' : 'env')
const variableSelectOptions = computed(() => {
  const url = providerUrl.value
  const options = variableOptions.value
  return typeof url !== 'string' && url.name && !options.some(option => option.value === url.name)
    ? [{ value: url.name, label: url.name }, ...options]
    : options
})

/**
 * Применяет последовательность точечных правок к Source и публикует результат только целиком валидным.
 */
function apply(operations: VocabSourcePatchOperation[]): boolean {
  const result = applyVocabSourcePatches(props.source, operations)
  if (!result.ok) {
    toast.error(t('vocabEditor.patchFailed'), { description: result.message })
    resetDrafts()
    return false
  }
  if (result.changed) {
    emit('update:source', result.source)
  }
  return true
}

function selectProviderKind(value: unknown): void {
  if (document.value) {
    apply(providerKindOperations(document.value, String(value) as ProviderKind, { identity: props.identity, url: defaultUrl() }))
  }
}

function urlField(): 'endpoint' | 'baseUrl' {
  return providerKind.value === 'rest' ? 'endpoint' : 'baseUrl'
}

function selectUrlMode(value: unknown): void {
  const mode = String(value) as UrlMode
  if (mode === urlMode.value) {
    return
  }
  const current = providerUrl.value
  if (mode === 'env') {
    const name = variableOptions.value.find(option => option.value.startsWith('ENDPOINT_'))?.value ?? variableOptions.value[0]?.value
    if (!name) {
      toast.error(t('vocabEditor.noVariables'))
      return
    }
    apply([{ type: 'set-provider-field', field: urlField(), value: { kind: 'env', name } }])
    return
  }
  const resolved = typeof current === 'string' ? current : String(Endge.workspace.variables.getValue(current.name) ?? '')
  apply([{ type: 'set-provider-field', field: urlField(), value: resolved.trim() || 'https://' }])
}

function commitUrl(): void {
  const value = urlDraft.value.trim()
  const current = providerUrl.value
  if (typeof current === 'string' && value !== current) {
    apply([{ type: 'set-provider-field', field: urlField(), value }])
  }
}

function selectVariable(value: unknown): void {
  const name = String(value ?? '').trim()
  if (name) {
    apply([{ type: 'set-provider-field', field: urlField(), value: { kind: 'env', name } }])
  }
}

function commitPath(): void {
  const value = pathDraft.value.trim()
  if (provider.value?.kind === 'rest' && value !== provider.value.path) {
    apply([{ type: 'set-provider-field', field: 'path', value }])
  }
}

function commitCollection(): void {
  const value = collectionDraft.value.trim()
  if (provider.value?.kind === 'payload' && value !== provider.value.collection) {
    apply([{ type: 'set-provider-field', field: 'collection', value }])
  }
}

function selectAuthMode(value: unknown): void {
  const mode = String(value) as VocabProviderAuth['mode']
  if (mode === providerAuth.value.mode) {
    return
  }
  if (mode === 'profile') {
    const profile = authProfileOptions.value[0]?.value
    if (!profile) {
      toast.error(t('vocabEditor.noAuthProfiles'))
      return
    }
    apply([{ type: 'set-provider-field', field: 'auth', value: { mode, profile } }])
    return
  }
  apply([{ type: 'set-provider-field', field: 'auth', value: { mode } }])
}

function selectAuthProfile(value: unknown): void {
  const profile = String(value ?? '').trim()
  if (profile) {
    apply([{ type: 'set-provider-field', field: 'auth', value: { mode: 'profile', profile } }])
  }
}

function commitItemsPath(): void {
  const form = itemsForm.value
  const value = itemsPathDraft.value.trim()
  if (form.kind === 'simple' && value !== (form.path ?? '')) {
    apply([{ type: 'set-items-path', path: value || null }])
  }
}

function toggleCache(value: boolean): void {
  apply([{ type: 'set-cache', cache: value ? { storage: 'indexeddb' } : null }])
}

function defaultUrl(): VocabProviderBaseUrl {
  const name = variableOptions.value.find(option => option.value.startsWith('ENDPOINT_'))?.value ?? variableOptions.value[0]?.value
  return name ? { kind: 'env', name } : 'https://'
}

function blurOnEnter(event: KeyboardEvent): void {
  (event.target as HTMLInputElement | null)?.blur()
}
</script>

<template>
  <div class="flex h-full min-h-0 flex-col bg-editor-surface">
    <div v-if="!document" class="grid h-full place-items-center p-8">
      <Card class="max-w-lg p-6 text-center">
        <FileCode2 class="mx-auto mb-3 size-8 text-muted-foreground" />
        <div class="font-medium">
          {{ $t('vocabEditor.invalidTitle') }}
        </div>
        <p class="mt-2 text-sm text-muted-foreground">
          {{ firstError?.message ?? $t('vocabEditor.invalidDescription') }}
        </p>
        <Button class="mt-4" variant="outline" @click="emit('openSource', firstError?.start ?? 0)">
          {{ $t('vocabEditor.openSource') }}
        </Button>
      </Card>
    </div>

    <template v-else>
      <div class="flex shrink-0 items-center gap-3 border-b px-4 py-2.5">
        <div class="flex size-8 items-center justify-center rounded-md bg-primary/10">
          <BookOpenText class="size-4 text-primary" />
        </div>
        <div class="min-w-0 flex-1">
          <div class="truncate text-sm font-medium">
            {{ $t('vocabEditor.title') }}
          </div>
          <div class="truncate text-xs text-muted-foreground">
            {{ $t('vocabEditor.subtitle', { identity }) }}
          </div>
        </div>
        <Badge variant="secondary">
          {{ providerKindLabel }}
        </Badge>
      </div>

      <ScrollArea class="min-h-0 flex-1">
        <div class="mx-auto max-w-3xl space-y-8 p-5">
          <section class="space-y-4" data-testid="vocab-form-source">
            <div class="flex items-center gap-2">
              <Server class="size-4 text-muted-foreground" />
              <h3 class="text-sm font-semibold">
                {{ $t('vocabEditor.sourceSection') }}
              </h3>
            </div>

            <div class="space-y-2">
              <Label>{{ $t('vocabEditor.providerKind') }}</Label>
              <Select :model-value="providerKind" @update:model-value="selectProviderKind">
                <SelectTrigger :aria-label="$t('vocabEditor.providerKind')">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">
                    {{ $t('vocabEditor.kind.none') }}
                  </SelectItem>
                  <SelectItem value="payload">
                    {{ $t('vocabEditor.kind.payload') }}
                  </SelectItem>
                  <SelectItem value="rest">
                    {{ $t('vocabEditor.kind.rest') }}
                  </SelectItem>
                </SelectContent>
              </Select>
              <p v-if="providerKind === 'none'" class="text-xs text-muted-foreground">
                {{ $t('vocabEditor.noneHint') }}
              </p>
            </div>

            <template v-if="provider">
              <div class="space-y-2">
                <Label>{{ providerKind === 'rest' ? $t('vocabEditor.endpoint') : $t('vocabEditor.baseUrl') }}</Label>
                <div class="grid grid-cols-[11rem_minmax(0,1fr)] gap-2">
                  <Select :model-value="urlMode" @update:model-value="selectUrlMode">
                    <SelectTrigger :aria-label="$t('vocabEditor.urlMode')">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="string">
                        {{ $t('vocabEditor.urlString') }}
                      </SelectItem>
                      <SelectItem value="env">
                        {{ $t('vocabEditor.urlEnv') }}
                      </SelectItem>
                    </SelectContent>
                  </Select>
                  <Input
                    v-if="urlMode === 'string'"
                    v-model="urlDraft"
                    spellcheck="false"
                    placeholder="https://api.example.com"
                    :aria-label="providerKind === 'rest' ? $t('vocabEditor.endpoint') : $t('vocabEditor.baseUrl')"
                    @change="commitUrl"
                    @keydown.enter="blurOnEnter"
                  />
                  <SearchableSelect
                    v-else
                    :model-value="typeof providerUrl === 'string' ? '' : providerUrl.name"
                    :options="variableSelectOptions"
                    :placeholder="$t('vocabEditor.selectVariable')"
                    :aria-label="$t('vocabEditor.urlEnv')"
                    @update:model-value="selectVariable"
                  />
                </div>
              </div>

              <div v-if="provider.kind === 'rest'" class="grid grid-cols-[minmax(0,1fr)_8rem] gap-3">
                <div class="space-y-2">
                  <Label for="vocab-rest-path">{{ $t('vocabEditor.path') }}</Label>
                  <Input
                    id="vocab-rest-path"
                    v-model="pathDraft"
                    spellcheck="false"
                    placeholder="/vocabs/airlines"
                    @change="commitPath"
                    @keydown.enter="blurOnEnter"
                  />
                </div>
                <div class="space-y-2">
                  <Label>{{ $t('vocabEditor.method') }}</Label>
                  <Select model-value="GET" disabled>
                    <SelectTrigger :aria-label="$t('vocabEditor.method')">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="GET">
                        {{ $t('vocabEditor.methodGet') }}
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div v-else class="space-y-2">
                <Label for="vocab-payload-collection">{{ $t('vocabEditor.collection') }}</Label>
                <Input
                  id="vocab-payload-collection"
                  v-model="collectionDraft"
                  spellcheck="false"
                  @change="commitCollection"
                  @keydown.enter="blurOnEnter"
                />
              </div>

              <div class="grid grid-cols-2 gap-3">
                <div class="space-y-2">
                  <Label>{{ $t('vocabEditor.authMode') }}</Label>
                  <Select :model-value="providerAuth.mode" @update:model-value="selectAuthMode">
                    <SelectTrigger :aria-label="$t('vocabEditor.authMode')">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="inherit">
                        {{ $t('vocabEditor.auth.inherit') }}
                      </SelectItem>
                      <SelectItem value="profile">
                        {{ $t('vocabEditor.auth.profile') }}
                      </SelectItem>
                      <SelectItem value="none">
                        {{ $t('vocabEditor.auth.none') }}
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div v-if="providerAuth.mode === 'profile'" class="space-y-2">
                  <Label>{{ $t('vocabEditor.authProfile') }}</Label>
                  <SearchableSelect
                    :model-value="providerAuth.profile"
                    :options="authProfileOptions"
                    :placeholder="$t('vocabEditor.authProfile')"
                    :aria-label="$t('vocabEditor.authProfile')"
                    @update:model-value="selectAuthProfile"
                  />
                </div>
              </div>
            </template>
          </section>

          <section class="space-y-4" data-testid="vocab-form-data">
            <div class="flex items-center gap-2">
              <Rows3 class="size-4 text-muted-foreground" />
              <h3 class="text-sm font-semibold">
                {{ $t('vocabEditor.dataSection') }}
              </h3>
            </div>
            <div v-if="itemsForm.kind === 'simple'" class="space-y-2">
              <Label for="vocab-items-path">{{ $t('vocabEditor.itemsPath') }}</Label>
              <Input
                id="vocab-items-path"
                v-model="itemsPathDraft"
                spellcheck="false"
                placeholder="items"
                @change="commitItemsPath"
                @keydown.enter="blurOnEnter"
              />
              <p class="text-xs text-muted-foreground">
                {{ $t('vocabEditor.itemsPathHint') }}
              </p>
              <p v-if="itemsForm.transforms > 0" class="text-xs text-muted-foreground">
                {{ $t('vocabEditor.transformsInSource', { count: itemsForm.transforms }) }}
              </p>
            </div>
            <div v-else class="flex items-center justify-between gap-3 rounded-md border border-dashed p-3 text-sm">
              <span class="text-muted-foreground">{{ $t('vocabEditor.itemsComplex') }}</span>
              <Button size="sm" variant="outline" class="gap-1.5" @click="emit('openSource', 0)">
                <FileCode2 class="size-3.5" />
                {{ $t('vocabEditor.openSource') }}
              </Button>
            </div>
          </section>

          <section class="space-y-4" data-testid="vocab-form-cache">
            <div class="flex items-center gap-2">
              <HardDrive class="size-4 text-muted-foreground" />
              <h3 class="text-sm font-semibold">
                {{ $t('vocabEditor.cacheSection') }}
              </h3>
            </div>
            <div class="flex items-start justify-between gap-4 rounded-md border p-3">
              <div class="space-y-1">
                <div class="flex items-center gap-2 text-sm font-medium">
                  <Database class="size-3.5 text-muted-foreground" />
                  {{ $t('vocabEditor.cacheIndexedDb') }}
                </div>
                <p class="text-xs text-muted-foreground">
                  {{ providerKind === 'rest' ? $t('vocabEditor.cacheHint') : $t('vocabEditor.cacheRestOnly') }}
                </p>
              </div>
              <Switch
                :checked="cacheEnabled"
                :disabled="providerKind !== 'rest'"
                :aria-label="$t('vocabEditor.cacheIndexedDb')"
                @update:checked="toggleCache"
              />
            </div>
          </section>
        </div>
      </ScrollArea>
    </template>
  </div>
</template>
