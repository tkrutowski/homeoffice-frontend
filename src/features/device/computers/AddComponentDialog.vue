<script setup lang="ts">
  import { computed, ref, watch } from 'vue';
  import moment from 'moment';
  import type { ComponentType, Computer, DesktopComputer } from '@/features/device/computers/types';
  import { deviceFitsSlot, partsOf } from '@/features/device/computers/computerModel';
  import type { Device } from '@/features/device/devices/types';
  import { componentLabel } from '@/features/device/devices/deviceComponent';
  import { computersByDeviceId } from '@/features/device/devices/deviceStatus';
  import { dialogClass, dialogPt, useDialogPosition } from '@/config/dialogPt';
  import { UtilsService } from '@/service/UtilsService';

  /** Wybór urządzenia do slotu: domyślnie pasujące rodzajem lub nazwą i tylko wolne (nieużyte w żadnym komputerze). */
  const props = defineProps<{
    slotType: ComponentType | null;
    computer: DesktopComputer | null;
    computers: Computer[];
    devices: Device[];
  }>();
  const emit = defineEmits<{ (e: 'close'): void; (e: 'pick', device: Device): void; (e: 'new-device'): void }>();

  const position = useDialogPosition();
  const search = ref('');
  const onlyFree = ref(true);
  const allTypes = ref(false);
  const selectedId = ref<number | null>(null);

  watch(
    () => props.slotType,
    () => {
      search.value = '';
      onlyFree.value = true;
      allTypes.value = false;
      selectedId.value = null;
    }
  );

  const usedIn = computed(() => computersByDeviceId(props.computers));
  const active = computed(() => props.devices.filter(d => d.activeStatus === 'ACTIVE'));
  const fits = (device: Device) => !!props.slotType && deviceFitsSlot(device, props.slotType.column);
  /** Gdy nic nie pasuje, zawężanie nie ma sensu - pokazujemy wszystko. */
  const hasMatchingType = computed(() => active.value.some(fits));

  const rows = computed(() => {
    const slot = props.slotType;
    if (!slot || !props.computer) return [];
    const inSlot = new Set(partsOf(props.computer, slot.column).map(p => p.id));
    const phrase = UtilsService.matchKey(search.value);
    return active.value
      .filter(d => !inSlot.has(d.id))
      .filter(d => allTypes.value || !hasMatchingType.value || fits(d))
      .filter(d => !onlyFree.value || !usedIn.value.has(d.id))
      .filter(d => !phrase || UtilsService.matchKey(d.name).includes(phrase))
      .map(device => ({
        device,
        usedIn: usedIn.value.get(device.id)?.name ?? null,
        meta: [
          componentLabel(device) || device.deviceType?.name,
          device.firm?.name,
          device.purchaseDate ? moment(device.purchaseDate).format('YYYY') : '',
        ]
          .filter(Boolean)
          .join(' · '),
      }));
  });

  const selected = computed(() => rows.value.find(r => r.device.id === selectedId.value)?.device ?? null);
</script>

<template>
  <Dialog
    :visible="slotType !== null"
    modal
    :position="position"
    :header="`Dodaj: ${slotType?.viewName ?? ''}`"
    :class="[dialogClass, 'max-w-xl']"
    :pt="dialogPt"
    @update:visible="emit('close')"
  >
    <div class="flex flex-col gap-3">
      <InputText v-model="search" placeholder="Szukaj po nazwie…" aria-label="Szukaj urządzenia" autofocus />
      <div class="flex flex-wrap items-center gap-4 text-sm">
        <label class="flex cursor-pointer items-center gap-2"><Checkbox v-model="onlyFree" binary /> Tylko wolne</label>
        <label v-if="hasMatchingType" class="flex cursor-pointer items-center gap-2">
          <Checkbox v-model="allTypes" binary /> Pokaż wszystkie urządzenia
        </label>
      </div>
      <ul class="flex max-h-80 flex-col overflow-y-auto">
        <li v-for="row in rows" :key="row.device.id" class="border-t border-surface-100 dark:border-surface-800">
          <label class="flex cursor-pointer items-center gap-3 py-2">
            <RadioButton v-model="selectedId" :value="row.device.id" />
            <span class="min-w-0 flex-1">
              <b class="block truncate text-sm font-semibold">{{ row.device.name }}</b>
              <span class="block truncate text-xs text-surface-600 dark:text-surface-400">{{ row.meta }}</span>
            </span>
            <Tag :value="row.usedIn ? `w: ${row.usedIn}` : 'wolny'" :severity="row.usedIn ? 'secondary' : 'success'" />
          </label>
        </li>
        <li v-if="!rows.length" class="py-3 text-sm text-surface-600 dark:text-surface-400">
          Brak pasujących urządzeń.
        </li>
      </ul>
      <Button
        label="Nowe urządzenie"
        icon="pi pi-plus"
        text
        size="small"
        class="self-start"
        @click="emit('new-device')"
      />
    </div>
    <template #footer>
      <Button label="Anuluj" text severity="secondary" @click="emit('close')" />
      <Button label="Dodaj do komputera" :disabled="!selected" @click="selected && emit('pick', selected)" />
    </template>
  </Dialog>
</template>
