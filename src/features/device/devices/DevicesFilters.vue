<script setup lang="ts">
  import type { Ref } from 'vue';
  import { computed } from 'vue';
  import type { Device } from '@/features/device/devices/types';
  import {
    DEVICES_SORT_OPTIONS,
    useDevicesCatalog,
    WARRANTY_OPTIONS,
  } from '@/features/device/devices/useDevicesCatalog';

  /** Pola filtrów i sortowania - w pasku na komputerze i w arkuszu na telefonie. */
  const props = defineProps<{ devices: Device[] }>();

  const devicesRef: Ref<Device[]> = computed(() => props.devices);
  const { types, firms, warranty, year, sortKey, typeOptions, firmOptions, yearOptions } =
    useDevicesCatalog(devicesRef);
</script>

<template>
  <MultiSelect
    v-model="types"
    :options="typeOptions"
    placeholder="Rodzaj"
    aria-label="Rodzaj urządzenia"
    filter
    :max-selected-labels="1"
    selected-items-label="Rodzaje: {0}"
    class="md:w-44"
  />
  <MultiSelect
    v-model="firms"
    :options="firmOptions"
    placeholder="Sklep"
    aria-label="Sklep"
    filter
    :max-selected-labels="1"
    selected-items-label="Sklepy: {0}"
    class="md:w-44"
  />
  <Select
    v-model="warranty"
    :options="WARRANTY_OPTIONS"
    option-label="label"
    option-value="value"
    placeholder="Gwarancja"
    aria-label="Gwarancja"
    show-clear
    class="md:w-44"
  />
  <Select
    v-model="year"
    :options="yearOptions"
    placeholder="Rok zakupu"
    aria-label="Rok zakupu"
    show-clear
    class="md:w-36"
  />
  <Select
    v-model="sortKey"
    :options="DEVICES_SORT_OPTIONS"
    option-label="label"
    option-value="value"
    aria-label="Sortowanie"
    class="md:w-52"
  />
</template>
