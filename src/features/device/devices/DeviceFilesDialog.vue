<script setup lang="ts">
  import { ref, watch } from 'vue';
  import { useToast } from 'primevue/usetoast';
  import type { AxiosError } from 'axios';
  import DeviceFilesField from '@/features/device/devices/form/DeviceFilesField.vue';
  import { useLinkDeviceFilesMutation } from '@/features/device/devices/queries/useDevicesMutations';
  import type { Device } from '@/features/device/devices/types';
  import type { FileInfo } from '@/types/FileInfo';
  import { dialogClass, dialogPt, useDialogPosition } from '@/config/dialogPt';

  /** „Wgraj pliki” z karty urządzenia: to samo pole co w formularzu, wgranie i dołączenie po „Dodaj”. */
  const props = defineProps<{ device: Device | null }>();
  const visible = defineModel<boolean>('visible', { required: true });

  const toast = useToast();
  const position = useDialogPosition();
  const linkMutation = useLinkDeviceFilesMutation();
  const field = ref<InstanceType<typeof DeviceFilesField> | null>(null);
  const files = ref<FileInfo[]>([]);
  const saving = ref(false);

  watch(visible, open => {
    if (open) files.value = [];
  });

  function close() {
    if (saving.value) return;
    field.value?.discardUploads();
    visible.value = false;
  }

  async function save() {
    const device = props.device;
    const current = field.value;
    if (!device || !current || saving.value) return;
    saving.value = true;
    try {
      const result = await current.uploadPending();
      await linkMutation.mutateAsync({ idDevice: device.id, files: result.files });
      current.keepUploads();
      visible.value = false;
      toast.add({ severity: 'success', summary: 'Dodano pliki', detail: device.name, life: 3000 });
    } catch (error) {
      const reason = error as AxiosError<{ message?: string }>;
      toast.add({
        severity: 'error',
        summary: 'Błąd',
        detail: reason.response?.data?.message ?? 'Nie dodano plików.',
        life: 5000,
      });
    } finally {
      saving.value = false;
    }
  }
</script>

<template>
  <Dialog
    :visible="visible"
    modal
    :position="position"
    :header="`Wgraj pliki · ${device?.name ?? ''}`"
    :closable="!saving"
    :close-on-escape="!saving"
    :class="[dialogClass, 'max-w-xl']"
    :pt="dialogPt"
    @update:visible="close"
  >
    <div class="flex flex-col gap-2">
      <DeviceFilesField ref="field" v-model="files" :can-set-image="false" />
    </div>
    <template #footer>
      <Button label="Anuluj" text severity="secondary" :disabled="saving" @click="close" />
      <Button label="Dodaj pliki" :loading="saving" :disabled="!files.length" @click="save" />
    </template>
  </Dialog>
</template>
