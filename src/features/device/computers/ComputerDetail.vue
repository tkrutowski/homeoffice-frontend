<script setup lang="ts">
  import { computed, ref } from 'vue';
  import type { MenuItem } from 'primevue/menuitem';
  import Menu from 'primevue/menu';
  import { isDesktop, isLaptop, type ComponentType, type Computer } from '@/features/device/computers/types';
  import {
    REQUIRED_SLOTS,
    SLOT_GROUPS,
    allParts,
    missingSlots,
    partsOf,
    slotByColumn,
  } from '@/features/device/computers/computerModel';
  import type { Device } from '@/features/device/devices/types';
  import { warrantyState } from '@/features/device/devices/deviceStatus';
  import { useDeviceDetails } from '@/features/device/devices/useDeviceDetails';
  import DeviceThumb from '@/features/device/devices/DeviceThumb.vue';
  import { UtilsService } from '@/service/UtilsService';

  /** Szczegóły komputera: sloty w grupach (desktop) albo specyfikacja (laptop). Zmiany zapisuje rodzic. */
  const props = defineProps<{
    computer: Computer;
    devicesById: Map<number, Device>;
    userName: string;
    canWrite: boolean;
    canDelete: boolean;
    saving: boolean;
  }>();
  const emit = defineEmits<{
    (e: 'back'): void;
    (e: 'edit'): void;
    (e: 'toggle-status'): void;
    (e: 'delete'): void;
    (e: 'add', slot: ComponentType): void;
    (e: 'remove', slot: ComponentType, index: number): void;
  }>();

  const { openDeviceDetails } = useDeviceDetails();

  /** Pełne dane z listy urządzeń; obiekt z komputera to zapas, zanim lista się wczyta. */
  const resolve = (part: Device) => props.devicesById.get(part.id) ?? part;
  const sumOf = (list: Device[]) => list.reduce((sum, p) => sum + (Number(p.purchaseAmount) || 0), 0);
  const parts = computed(() => allParts(props.computer).map(resolve));
  const underWarranty = computed(() => parts.value.filter(p => ['VALID', 'ENDING'].includes(warrantyState(p))).length);
  const missing = computed(() => (props.computer.activeStatus === 'ACTIVE' ? missingSlots(props.computer) : []));

  const tiles = computed(() => [
    { label: 'Wartość', value: UtilsService.formatCurrency(sumOf(parts.value)) },
    { label: 'Podzespoły', value: String(parts.value.length) },
    { label: 'Na gwarancji', value: `${underWarranty.value} z ${parts.value.length}` },
  ]);

  const groups = computed(() => {
    const computer = props.computer;
    if (!isDesktop(computer)) return [];
    return SLOT_GROUPS.map(group => ({
      label: group.label,
      slots: group.slots.map(column => {
        const items = partsOf(computer, column).map(resolve);
        const price = sumOf(items);
        return {
          type: slotByColumn.get(column)!,
          items,
          price: price > 0 ? UtilsService.formatCurrency(price) : '',
          required: REQUIRED_SLOTS.includes(column),
        };
      }),
    }));
  });

  const laptopRows = computed(() => {
    const computer = props.computer;
    if (!isLaptop(computer)) return [];
    return [
      { label: 'Procesor', value: computer.cpu },
      { label: 'Karta graficzna', value: computer.gpu },
      { label: 'Pamięć RAM', value: computer.ram },
      { label: 'Dysk', value: computer.storage },
      { label: 'Wyświetlacz', value: computer.display },
    ];
  });

  const spec = (device: Device) => {
    const details = device.details instanceof Map ? [...device.details.values()] : Object.values(device.details ?? {});
    return (details as string[]).slice(0, 2).join(' · ');
  };

  const menu = ref<InstanceType<typeof Menu> | null>(null);
  const menuItems = ref<MenuItem[]>([]);
  function openMenu(event: Event, items: MenuItem[]) {
    menuItems.value = items;
    menu.value?.toggle(event);
  }
  function computerMenu(event: Event) {
    const items: MenuItem[] = [];
    if (props.canWrite) {
      const label = props.computer.activeStatus === 'ACTIVE' ? 'Ustaw jako nieaktywny' : 'Ustaw jako aktywny';
      items.push(
        { label: 'Edytuj', icon: 'pi pi-pencil', command: () => emit('edit') },
        { label, icon: 'pi pi-power-off', command: () => emit('toggle-status') }
      );
    }
    if (props.canDelete) items.push({ label: 'Usuń komputer', icon: 'pi pi-trash', command: () => emit('delete') });
    openMenu(event, items);
  }
  const partMenu = (event: Event, slot: ComponentType, device: Device, index: number) =>
    openMenu(event, [
      { label: 'Karta urządzenia', icon: 'pi pi-info-circle', command: () => openDeviceDetails(device.id) },
      { label: 'Wyjmij z komputera', icon: 'pi pi-times', command: () => emit('remove', slot, index) },
    ]);

  const mutedClass = 'text-surface-600 dark:text-surface-400';
  const cardClass = 'rounded-xl border border-surface-200 bg-surface-0 dark:border-surface-700 dark:bg-surface-900';
</script>

<template>
  <div class="flex min-w-0 flex-col gap-4">
    <Menu ref="menu" :model="menuItems" popup />
    <div class="flex flex-wrap items-center gap-2">
      <Button
        icon="pi pi-arrow-left"
        text
        rounded
        severity="secondary"
        class="md:hidden!"
        aria-label="Wstecz"
        @click="emit('back')"
      />
      <h2 class="min-w-0 truncate text-2xl font-bold">{{ computer.name }}</h2>
      <Tag :value="isLaptop(computer) ? 'Laptop' : 'Desktop'" severity="secondary" />
      <Tag
        :value="computer.activeStatus === 'ACTIVE' ? 'Aktywny' : 'Nieaktywny'"
        :severity="computer.activeStatus === 'ACTIVE' ? 'success' : 'secondary'"
      />
      <span class="text-sm" :class="mutedClass">{{ userName }}</span>
      <span class="flex-1" />
      <i v-if="saving" class="pi pi-spin pi-spinner text-primary" aria-label="Zapisywanie" />
      <Button
        v-if="canWrite"
        label="Edytuj"
        outlined
        severity="secondary"
        size="small"
        class="max-md:hidden!"
        @click="emit('edit')"
      />
      <Button
        v-if="canWrite || canDelete"
        icon="pi pi-ellipsis-v"
        text
        rounded
        severity="secondary"
        aria-label="Więcej"
        @click="computerMenu"
      />
    </div>
    <p v-if="computer.info" class="text-sm whitespace-pre-line" :class="mutedClass">{{ computer.info }}</p>

    <dl v-if="isDesktop(computer)" class="grid grid-cols-3 gap-2">
      <div v-for="tile in tiles" :key="tile.label" :class="cardClass" class="px-3 py-2">
        <dt class="text-xs" :class="mutedClass">{{ tile.label }}</dt>
        <dd class="font-bold">{{ tile.value }}</dd>
      </div>
    </dl>

    <Message v-if="missing.length" severity="warn" :closable="false">
      Brakuje: {{ missing.map(m => m.viewName.toLowerCase()).join(', ') }}
    </Message>

    <section v-for="group in groups" :key="group.label" :class="cardClass">
      <h3 class="px-4 pt-3 pb-1 text-[15px] font-bold">{{ group.label }}</h3>
      <div
        v-for="slot in group.slots"
        :key="slot.type.column"
        class="grid grid-cols-1 gap-x-3 gap-y-1 border-t border-surface-100 px-4 py-2 md:grid-cols-[10rem_minmax(0,1fr)_7rem] dark:border-surface-800"
      >
        <div class="text-[13px]" :class="mutedClass">
          {{ slot.type.viewName }}
          <span v-if="slot.type.max > 1" class="text-xs">· {{ slot.items.length }} / {{ slot.type.max }}</span>
        </div>
        <div class="flex min-w-0 flex-col items-start gap-1">
          <div
            v-for="(device, index) in slot.items"
            :key="`${device.id}-${index}`"
            class="flex w-full items-center gap-2"
          >
            <button
              type="button"
              class="flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-left"
              @click="openDeviceDetails(device.id)"
            >
              <DeviceThumb :src="device.imageUrl" :alt="device.name" class="size-9 shrink-0 rounded-md" />
              <span class="min-w-0">
                <b class="block truncate text-sm font-semibold">{{ device.name }}</b>
                <span class="block truncate text-xs" :class="mutedClass">{{ spec(device) }}</span>
              </span>
            </button>
            <Button
              v-if="canWrite"
              icon="pi pi-ellipsis-v"
              text
              rounded
              size="small"
              severity="secondary"
              :disabled="saving"
              :aria-label="`Akcje: ${device.name}`"
              @click="partMenu($event, slot.type, device, index)"
            />
          </div>
          <Button
            v-if="canWrite && slot.items.length < slot.type.max"
            :label="slot.required && !slot.items.length ? 'Dodaj · wymagany' : 'Dodaj'"
            icon="pi pi-plus"
            size="small"
            :text="slot.items.length > 0"
            :outlined="!slot.items.length"
            :severity="slot.required && !slot.items.length ? 'danger' : 'secondary'"
            :disabled="saving"
            :aria-label="`Dodaj: ${slot.type.viewName}`"
            @click="emit('add', slot.type)"
          />
          <span v-else-if="!slot.items.length" class="text-sm" :class="mutedClass">brak</span>
        </div>
        <div class="text-right text-sm font-semibold max-md:hidden">{{ slot.price }}</div>
      </div>
    </section>

    <dl v-if="isLaptop(computer)" :class="cardClass" class="px-4 py-2">
      <div
        v-for="row in laptopRows"
        :key="row.label"
        class="flex justify-between gap-3 border-b border-surface-100 py-2 text-sm last:border-0 dark:border-surface-800"
      >
        <dt :class="mutedClass">{{ row.label }}</dt>
        <dd class="text-right font-semibold">{{ row.value || '—' }}</dd>
      </div>
    </dl>
  </div>
</template>
