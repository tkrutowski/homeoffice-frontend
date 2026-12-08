<script setup lang="ts">
  import { computed } from 'vue';
  import type { Computer } from '@/features/device/computers/types';
  import { isLaptop } from '@/features/device/computers/types';
  import { allParts, computerLocation, computerSpec, missingSlots } from '@/features/device/computers/computerModel';
  import type { Device } from '@/features/device/devices/types';
  import { UtilsService } from '@/service/UtilsService';

  /** Lista komputerów z filtrem Aktywne / Wszystkie. */
  const props = defineProps<{
    computers: Computer[];
    selected: Computer | null;
    devicesById: Map<number, Device>;
    userName: (idUser: number) => string;
    canAdd: boolean;
  }>();
  const emit = defineEmits<{ (e: 'add'): void }>();
  const onlyActive = defineModel<boolean>('onlyActive', { required: true });

  const rows = computed(() =>
    props.computers
      .filter(c => !onlyActive.value || c.activeStatus === 'ACTIVE')
      .map(computer => {
        const parts = allParts(computer);
        const missing = missingSlots(computer);
        const value = parts.reduce(
          (sum, p) => sum + (Number(props.devicesById.get(p.id)?.purchaseAmount ?? p.purchaseAmount) || 0),
          0
        );
        let chip = { label: isLaptop(computer) ? 'Laptop' : 'Desktop', severity: 'secondary' };
        if (computer.activeStatus !== 'ACTIVE') chip = { label: 'Nieaktywny', severity: 'secondary' };
        else if (missing.length) chip = { label: `Brakuje: ${missing.length}`, severity: 'danger' };
        const count = parts.length
          ? `${parts.length} ${UtilsService.pluralPl(parts.length, 'podzespół', 'podzespoły', 'podzespołów')}`
          : '';
        return {
          computer,
          chip,
          meta: [props.userName(computer.idUser), count].filter(Boolean).join(' · '),
          value: value > 0 ? UtilsService.formatCurrency(value) : '',
          selected: props.selected?.id === computer.id && props.selected?.computerType === computer.computerType,
        };
      })
  );
</script>

<template>
  <div class="flex flex-col gap-3">
    <div class="flex items-center gap-2">
      <h1 class="flex-1 text-xl font-bold">Komputery</h1>
      <Button v-if="canAdd" label="Nowy" icon="pi pi-plus" size="small" @click="emit('add')" />
    </div>
    <SelectButton
      v-model="onlyActive"
      :options="[
        { label: 'Aktywne', value: true },
        { label: 'Wszystkie', value: false },
      ]"
      option-label="label"
      option-value="value"
      :allow-empty="false"
      size="small"
    />
    <router-link
      v-for="row in rows"
      :key="`${row.computer.computerType}-${row.computer.id}`"
      :to="computerLocation(row.computer)"
      class="flex flex-col gap-1 rounded-xl border bg-surface-0 px-4 py-3 dark:bg-surface-900"
      :class="[
        row.selected ? 'border-primary ring-1 ring-primary' : 'border-surface-200 dark:border-surface-700',
        row.computer.activeStatus === 'ACTIVE' ? '' : 'opacity-60',
      ]"
    >
      <span class="flex items-center gap-2">
        <b class="min-w-0 flex-1 truncate">{{ row.computer.name }}</b>
        <Tag :value="row.chip.label" :severity="row.chip.severity" />
      </span>
      <span class="truncate text-[13px] text-surface-600 dark:text-surface-400">{{ computerSpec(row.computer) }}</span>
      <span class="flex justify-between gap-2 text-xs text-surface-600 dark:text-surface-400">
        <span class="truncate">{{ row.meta }}</span>
        <b class="text-surface-900 dark:text-surface-0">{{ row.value }}</b>
      </span>
    </router-link>
    <p v-if="!rows.length" class="text-sm text-surface-600 dark:text-surface-400">Brak komputerów.</p>
  </div>
</template>
