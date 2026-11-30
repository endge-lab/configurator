<script setup lang="ts">
import type { ConfiguratorRelease, ReleaseDownloadLink } from '@/features/configurator-releases/domain/types/configurator-release.type'
import { onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { toast } from 'vue-sonner'
import { Configurator } from '@/app/Configurator'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { copyTextToClipboard } from '@/shared/tools/clipboard'

const props = defineProps<{ release: ConfiguratorRelease }>()
const emit = defineEmits<{ close: [] }>()

const { t, locale } = useI18n()
const workspaceIdentity = Configurator.context.workspaceIdentity
const link = ref<ReleaseDownloadLink | null>(null)
const busy = ref(false)
const loading = ref(true)
const loadFailed = ref(false)

function isCurrentWorkspace(): boolean {
  if (Configurator.context.workspaceIdentity !== workspaceIdentity) {
    emit('close')
    return false
  }
  return true
}

async function loadLink(): Promise<void> {
  if (!isCurrentWorkspace()) {
    return
  }
  loading.value = true
  loadFailed.value = false
  try {
    const current = await Configurator.releases.getDownloadLink(props.release.identity)
    if (isCurrentWorkspace()) {
      link.value = current
    }
  }
  catch {
    loadFailed.value = true
  }
  finally {
    loading.value = false
  }
}

onMounted(loadLink)

async function issueLink(): Promise<void> {
  if (!isCurrentWorkspace()) {
    return
  }
  busy.value = true
  try {
    link.value = await Configurator.releases.issueDownloadLink(props.release.identity)
  }
  catch {
    toast.error(t('releaseDownload.failed'))
  }
  finally {
    busy.value = false
  }
}

async function revokeLink(): Promise<void> {
  if (!isCurrentWorkspace()) {
    return
  }
  busy.value = true
  try {
    await Configurator.releases.revokeDownloadLink(props.release.identity)
    link.value = null
    toast.success(t('releaseDownload.revoked'))
  }
  catch {
    toast.error(t('releaseDownload.failed'))
  }
  finally {
    busy.value = false
  }
}

async function copyLink(): Promise<void> {
  if (!isCurrentWorkspace()) {
    return
  }
  const url = link.value?.url
  if (url && await copyTextToClipboard(url)) {
    toast.success(t('releaseDownload.copied'))
  }
  else {
    toast.error(t('releaseDownload.copyFailed'))
  }
}
</script>

<template>
  <Dialog :open="true" @update:open="!$event && !busy && emit('close')">
    <DialogContent>
      <DialogHeader>
        <DialogTitle>{{ t('releaseDownload.title') }}</DialogTitle>
        <DialogDescription>{{ t('releaseDownload.description') }}</DialogDescription>
      </DialogHeader>
      <p class="text-sm font-medium">
        {{ release.displayName }}
      </p>
      <p v-if="loading" class="text-xs text-muted-foreground" role="status">
        {{ t('releaseDownload.loading') }}
      </p>
      <p v-else-if="loadFailed" class="text-xs text-muted-foreground" role="alert">
        {{ t('releaseDownload.loadFailed') }}
      </p>
      <div v-else-if="link?.url" class="grid min-w-0 gap-2">
        <Input :model-value="link.url" :aria-label="t('releaseDownload.link')" readonly />
        <p class="text-xs text-muted-foreground">
          {{ t('releaseDownload.permanent') }}
        </p>
      </div>
      <p v-else-if="link?.expiresAt" class="text-xs text-muted-foreground">
        {{ t('releaseDownload.legacy', { date: new Date(link.expiresAt).toLocaleString(locale) }) }}
      </p>
      <DialogFooter v-if="loadFailed">
        <Button @click="loadLink">
          {{ t('releaseDownload.retry') }}
        </Button>
      </DialogFooter>
      <DialogFooter v-else-if="!loading">
        <Button v-if="link" variant="outline" :disabled="busy" @click="revokeLink">
          {{ t('releaseDownload.revoke') }}
        </Button>
        <Button :variant="link?.url ? 'outline' : 'default'" :disabled="busy" @click="issueLink">
          {{ link ? t('releaseDownload.replace') : t('releaseDownload.issue') }}
        </Button>
        <Button v-if="link?.url" :disabled="busy" @click="copyLink">
          {{ t('releaseDownload.copy') }}
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>
