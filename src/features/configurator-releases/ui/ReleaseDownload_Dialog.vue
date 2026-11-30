<script setup lang="ts">
import type { ConfiguratorRelease } from '@/features/configurator-releases/domain/types/configurator-release.type'
import { ref } from 'vue'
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
const link = ref<{ url: string, expiresAt: string } | null>(null)
const busy = ref(false)

async function issueLink(): Promise<void> {
  if (Configurator.context.workspaceIdentity !== workspaceIdentity) {
    emit('close')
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
  if (Configurator.context.workspaceIdentity !== workspaceIdentity) {
    emit('close')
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
  if (link.value && await copyTextToClipboard(link.value.url)) {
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
      <div v-if="link" class="grid min-w-0 gap-2">
        <Input :model-value="link.url" :aria-label="t('releaseDownload.link')" readonly />
        <p class="text-xs text-muted-foreground">
          {{ t('releaseDownload.expires', { date: new Date(link.expiresAt).toLocaleString(locale) }) }}
        </p>
      </div>
      <DialogFooter>
        <Button variant="outline" :disabled="busy" @click="revokeLink">
          {{ t('releaseDownload.revoke') }}
        </Button>
        <Button v-if="link" :disabled="busy" @click="copyLink">
          {{ t('releaseDownload.copy') }}
        </Button>
        <Button v-else :disabled="busy" @click="issueLink">
          {{ t('releaseDownload.issue') }}
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>
