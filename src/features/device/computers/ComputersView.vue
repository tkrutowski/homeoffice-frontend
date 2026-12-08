<script setup lang="ts">
  import { computed, onMounted, ref, watch } from 'vue';
  import { useRoute, useRouter } from 'vue-router';
  import { useToast } from 'primevue/usetoast';
  import TheMenuDevice from '@/features/device/_shared/TheMenuDevice.vue';
  import MainPageShell from '@/components/layout/MainPageShell.vue';
  import ConfirmationDialog from '@/components/ConfirmationDialog.vue';
  import ComputerList from '@/features/device/computers/ComputerList.vue';
  import ComputerDetail from '@/features/device/computers/ComputerDetail.vue';
  import ComputerDialog from '@/features/device/computers/ComputerDialog.vue';
  import AddComponentDialog from '@/features/device/computers/AddComponentDialog.vue';
  import { isDesktop, type ComponentType, type Computer } from '@/features/device/computers/types';
  import { computerLocation, withPart, withoutPart } from '@/features/device/computers/computerModel';
  import { useComputersListQuery } from '@/features/device/computers/queries/useComputersQueries';
  import {
    useDeleteComputerMutation,
    useUpdateComputerMutation,
    useUpdateComputerStatusMutation,
  } from '@/features/device/computers/queries/useComputersMutations';
  import { useDevicesListQuery } from '@/features/device/devices/queries/useDevicesQueries';
  import { toDevicePayload } from '@/features/device/devices/api/devicesApi';
  import type { Device } from '@/features/device/devices/types';
  import { useUsersStore } from '@/stores/users';
  import { useAuthorizationStore } from '@/stores/authorization';
  import { useMediaQuery } from '@/composables/useMediaQuery';
  import { UtilsService } from '@/service/UtilsService';

  /** Komputery: od md lista + szczegóły, na telefonie lista albo strona komputera. */
  const route = useRoute();
  const router = useRouter();
  const toast = useToast();
  const userStore = useUsersStore();
  const authorizationStore = useAuthorizationStore();
  const isWideScreen = useMediaQuery('(min-width: 768px)');

  const computersQuery = useComputersListQuery();
  const devicesQuery = useDevicesListQuery();
  const updateMutation = useUpdateComputerMutation();
  const statusMutation = useUpdateComputerStatusMutation();
  const deleteMutation = useDeleteComputerMutation();

  const computers = computed(() => computersQuery.data.value ?? []);
  const devices = computed(() => devicesQuery.data.value ?? []);
  const devicesById = computed(() => new Map(devices.value.map(d => [d.id, d])));
  const onlyActive = ref(true);

  const isDetailRoute = computed(() => route.name === 'ComputerDetail');
  // Szeroki ekran pokazuje od razu pierwszy aktywny komputer.
  const selected = computed<Computer | null>(() => {
    if (isDetailRoute.value) {
      const { type, id } = route.params;
      return computers.value.find(c => String(c.id) === id && c.computerType.toLowerCase() === type) ?? null;
    }
    if (!isWideScreen.value) return null;
    return computers.value.find(c => c.activeStatus === 'ACTIVE') ?? computers.value[0] ?? null;
  });

  const userName = (idUser: number) => userStore.getUserName(idUser)?.firstName ?? '';
  onMounted(() => {
    if (!userStore.userNames.length) void userStore.getUserNamesFromDb();
  });

  const back = () => void router.push({ name: 'Computers' });

  // ===== Nowy / edycja =====
  const showDialog = ref(false);
  const editing = ref<Computer | null>(null);
  function openDialog(computer: Computer | null) {
    editing.value = computer;
    showDialog.value = true;
  }
  // „Dodaj → Komputer” z paska modułu: `?new=1` otwiera okno i znika z adresu.
  watch(
    () => route.query.new,
    value => {
      if (!value) return;
      openDialog(null);
      void router.replace({ query: { ...route.query, new: undefined } });
    },
    { immediate: true }
  );
  function onSaved(computer: Computer) {
    toast.add({ severity: 'success', summary: 'Zapisano komputer', detail: computer.name, life: 3000 });
    if (!editing.value && computer.id) void router.push(computerLocation(computer));
  }

  // ===== Zmiany zapisywane od razu =====
  const saving = computed(() => updateMutation.isPending.value || statusMutation.isPending.value);
  const fail = (detail: string) => toast.add({ severity: 'error', summary: 'Błąd', detail, life: 4000 });

  async function save(computer: Computer, done: string) {
    try {
      await updateMutation.mutateAsync(computer);
      toast.add({ severity: 'success', summary: done, life: 2500 });
    } catch {
      fail('Nie zapisano zmiany w komputerze.');
    }
  }

  const addSlot = ref<ComponentType | null>(null);
  const desktop = computed(() => (selected.value && isDesktop(selected.value) ? selected.value : null));

  function addPart(device: Device) {
    const slot = addSlot.value;
    addSlot.value = null;
    if (!slot || !desktop.value) return;
    // Backend zapisuje tylko id, ale czyta cały obiekt - daty i parametry muszą być w formacie API.
    const part = toDevicePayload(device) as unknown as Device;
    void save(withPart(desktop.value, slot.column, part), `Dodano: ${device.name}`);
  }
  function removePart(slot: ComponentType, index: number) {
    if (desktop.value) void save(withoutPart(desktop.value, slot.column, index), `Wyjęto: ${slot.viewName}`);
  }
  function newDevice() {
    addSlot.value = null;
    void router.push({ name: 'Device', params: { isEdit: 'false', deviceId: 0 } });
  }

  const typeOf = (computer: Computer) => computer.computerType as 'DESKTOP' | 'LAPTOP';

  async function toggleStatus() {
    const computer = selected.value;
    if (!computer?.id) return;
    const status = computer.activeStatus === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    try {
      await statusMutation.mutateAsync({ computerId: computer.id, status, type: typeOf(computer) });
    } catch {
      fail('Nie zmieniono statusu.');
    }
  }

  const toDelete = ref<Computer | null>(null);
  async function confirmDelete() {
    const computer = toDelete.value;
    toDelete.value = null;
    if (!computer?.id) return;
    try {
      await deleteMutation.mutateAsync({ computerId: computer.id, type: typeOf(computer) });
      toast.add({ severity: 'success', summary: 'Usunięto komputer', detail: computer.name, life: 3000 });
      back();
    } catch {
      fail('Nie usunięto komputera.');
    }
  }
</script>

<template>
  <ComputerDialog v-model:visible="showDialog" :computer="editing" @saved="onSaved" />
  <AddComponentDialog
    :slot-type="addSlot"
    :computer="desktop"
    :computers="computers"
    :devices="devices"
    @close="addSlot = null"
    @pick="addPart"
    @new-device="newDevice"
  />
  <ConfirmationDialog
    :visible="toDelete !== null"
    title="Usunąć komputer?"
    :msg="`<b>${UtilsService.escapeHtml(toDelete?.name ?? '')}</b> - urządzenia zostaną w spisie`"
    label="Usuń"
    @save="confirmDelete"
    @cancel="toDelete = null"
  />

  <MainPageShell>
    <template #top>
      <TheMenuDevice />
    </template>

    <div class="mx-auto w-full max-w-7xl p-4 text-surface-900 md:p-6 dark:text-surface-0">
      <Skeleton v-if="computersQuery.isLoading.value" height="24rem" />
      <div v-else class="grid grid-cols-1 items-start gap-6 md:grid-cols-[18rem_minmax(0,1fr)]">
        <ComputerList
          v-model:only-active="onlyActive"
          :class="isDetailRoute ? 'max-md:hidden!' : ''"
          :computers="computers"
          :selected="selected"
          :devices-by-id="devicesById"
          :user-name="userName"
          :can-add="authorizationStore.hasAccessComputerWrite"
          @add="openDialog(null)"
        />
        <ComputerDetail
          v-if="selected"
          :class="isDetailRoute ? '' : 'max-md:hidden!'"
          :computer="selected"
          :devices-by-id="devicesById"
          :user-name="userName(selected.idUser)"
          :can-write="authorizationStore.hasAccessComputerWrite"
          :can-delete="authorizationStore.hasAccessComputerDelete"
          :saving="saving"
          @back="back"
          @edit="openDialog(selected)"
          @toggle-status="toggleStatus"
          @delete="toDelete = selected"
          @add="addSlot = $event"
          @remove="removePart"
        />
        <p v-else-if="isDetailRoute" class="text-surface-600 dark:text-surface-400">
          Nie znaleziono komputera.
          <router-link :to="{ name: 'Computers' }" class="text-primary">Wróć do listy</router-link>
        </p>
      </div>
    </div>
  </MainPageShell>
</template>
