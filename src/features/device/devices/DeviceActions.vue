<script setup lang="ts">
  import { computed, ref } from 'vue';
  import { useRouter } from 'vue-router';
  import { useToast } from 'primevue/usetoast';
  import type { AxiosError } from 'axios';
  import type { MenuItem } from 'primevue/menuitem';
  import Menu from 'primevue/menu';
  import ConfirmationDialog from '@/components/ConfirmationDialog.vue';
  import FileUploadDialog from '@/components/FileUploadDialog.vue';
  import { UtilsService } from '@/service/UtilsService';
  import type { Device } from '@/features/device/devices/types';
  import type { FileInfo } from '@/types/FileInfo';
  import {
    useDeleteDeviceMutation,
    useLinkDeviceFilesMutation,
    useUpdateDeviceStatusMutation,
  } from '@/features/device/devices/queries/useDevicesMutations';

  /** Akcje na urządzeniu: menu „⋮”, edycja, wgranie plików, zmiana statusu i usunięcie (przez ref). */
  const emit = defineEmits<{ (e: 'deleted'): void }>();

  const router = useRouter();
  const toast = useToast();
  const deleteMutation = useDeleteDeviceMutation();
  const statusMutation = useUpdateDeviceStatusMutation();
  const linkFilesMutation = useLinkDeviceFilesMutation();

  const target = ref<Device | null>(null);
  const confirm = ref<'delete' | 'status' | null>(null);
  const showUpload = ref(false);

  const edit = (device: Device, query?: Record<string, string>) =>
    router.push({ name: 'Device', params: { isEdit: 'true', deviceId: device.id }, query });
  const upload = (device: Device) => {
    target.value = device;
    showUpload.value = true;
  };
  const ask = (device: Device, kind: 'delete' | 'status') => {
    target.value = device;
    confirm.value = kind;
  };

  const menu = ref<InstanceType<typeof Menu> | null>(null);
  const menuItems = ref<MenuItem[]>([]);
  function openMenu(event: Event, device: Device) {
    menuItems.value = [
      { label: 'Edytuj', icon: 'pi pi-pencil', command: () => void edit(device) },
      { label: 'Wgraj pliki', icon: 'pi pi-upload', command: () => upload(device) },
      {
        label: 'Uzupełnij parametry z AI',
        icon: 'pi pi-sparkles',
        command: () => void edit(device, { ai: 'params' }),
      },
      {
        label: device.activeStatus === 'ACTIVE' ? 'Ustaw jako nieaktywne' : 'Ustaw jako aktywne',
        icon: 'pi pi-power-off',
        command: () => ask(device, 'status'),
      },
      { label: 'Usuń', icon: 'pi pi-trash', command: () => ask(device, 'delete') },
    ];
    menu.value?.toggle(event);
  }

  const title = computed(() => (confirm.value === 'delete' ? 'Usunąć urządzenie?' : 'Zmienić status?'));
  const message = computed(() => {
    if (!target.value) return '';
    const name = `<b>${UtilsService.escapeHtml(target.value.name)}</b>`;
    if (confirm.value === 'delete') return name;
    return `${name} → ${target.value.activeStatus === 'ACTIVE' ? 'nieaktywne' : 'aktywne'}`;
  });

  function fail(error: AxiosError, detail: string) {
    const forbidden = error.response?.status === 403;
    toast.add({
      severity: forbidden ? 'warn' : 'error',
      summary: 'Błąd',
      detail: forbidden ? 'Nie masz uprawnień do tej operacji.' : detail,
      life: 4000,
    });
  }
  const ok = (detail: string) => toast.add({ severity: 'success', summary: 'Potwierdzenie', detail, life: 3000 });

  async function submit() {
    const device = target.value;
    const kind = confirm.value;
    confirm.value = null;
    if (!device || !kind) return;
    try {
      if (kind === 'delete') {
        await deleteMutation.mutateAsync(device.id);
        ok(`Usunięto urządzenie: ${device.name}`);
        emit('deleted');
      } else {
        const status = device.activeStatus === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
        await statusMutation.mutateAsync({ deviceId: device.id, status });
        ok(`Zmieniono status: ${device.name}`);
      }
    } catch (error) {
      fail(error as AxiosError, kind === 'delete' ? 'Nie usunięto urządzenia.' : 'Nie zmieniono statusu.');
    }
  }

  async function saveFiles(files: FileInfo[]) {
    if (!target.value || files.length === 0) return;
    try {
      await linkFilesMutation.mutateAsync({ idDevice: target.value.id, files });
      ok('Zapisano pliki');
    } catch (error) {
      fail(error as AxiosError, 'Nie zapisano plików.');
    }
  }

  const remove = (device: Device) => ask(device, 'delete');

  defineExpose({ openMenu, upload, remove });
</script>

<template>
  <Menu ref="menu" :model="menuItems" popup />
  <ConfirmationDialog
    :visible="confirm !== null"
    :title="title"
    :msg="message"
    :label="confirm === 'delete' ? 'Usuń' : 'Zmień'"
    @save="submit"
    @cancel="confirm = null"
  />
  <FileUploadDialog
    v-model:visible="showUpload"
    module="DEVICE_FILES"
    header="Wgraj pliki"
    :closable="true"
    :close-on-escape="true"
    @save="saveFiles"
  />
</template>
