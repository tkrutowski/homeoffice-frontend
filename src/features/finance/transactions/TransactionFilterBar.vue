<script setup lang="ts">
  /**
   * Filtry Transakcji (Lista i Analiza). Komputer: pasek - wyszukiwanie, rodzaj, okienka Kategoria / Etykieta /
   * Osoby (administrator) / Kwota i „Wyczyść”. Telefon: pole wyszukiwania + „Filtry · N” (arkusz od dołu,
   * zmiany działają od razu). Stan w `useBankTransactionFilters`.
   */
  import { computed, ref } from 'vue';
  import Popover from 'primevue/popover';
  import {
    TRANSACTION_FLOW_FILTERS,
    type BankTransactionFilters,
  } from '@/features/finance/transactions/useBankTransactionFilters';
  import { UtilsService } from '@/service/UtilsService';

  const props = withDefaults(
    defineProps<{ filters: BankTransactionFilters; compact: boolean; showSearch?: boolean }>(),
    {
      showSearch: true,
    }
  );

  const {
    search,
    flow,
    selectedCategoryIds,
    selectedLabelIds,
    selectedUserIds,
    amountMin,
    amountMax,
    categoryOptions,
    labels,
    isAdmin,
    peopleOptions,
    activeFilterCount,
    peopleChanged,
    resetFilters,
  } = props.filters;

  const categoryPopover = ref<InstanceType<typeof Popover> | null>(null);
  const labelPopover = ref<InstanceType<typeof Popover> | null>(null);
  const peoplePopover = ref<InstanceType<typeof Popover> | null>(null);
  const amountPopover = ref<InstanceType<typeof Popover> | null>(null);
  const showSheet = ref(false);

  function namesLabel(base: string, ids: number[], options: { id: number; name?: string }[]) {
    if (ids.length === 0) return base;
    const names = ids.map(id => options.find(o => o.id === id)?.name).filter(Boolean) as string[];
    const shown = names.slice(0, 2).join(', ');
    return `${base}: ${shown}${names.length > 2 ? ` +${names.length - 2}` : ''}`;
  }

  const categoryLabel = computed(() =>
    namesLabel('Kategoria', selectedCategoryIds.value, props.filters.categories.value)
  );
  const labelLabel = computed(() => namesLabel('Etykieta', selectedLabelIds.value, labels.value));
  const people = computed(() => peopleOptions.value.map(u => ({ id: u.id, name: `${u.firstName} ${u.lastName}` })));
  const peopleLabel = computed(() => namesLabel('Osoby', selectedUserIds.value, people.value));

  const amountLabel = computed(() => {
    const min = amountMin.value;
    const max = amountMax.value;
    if (min === null && max === null) return 'Kwota';
    if (min !== null && max !== null)
      return `Kwota: ${UtilsService.formatCurrency(min)} – ${UtilsService.formatCurrency(max)}`;
    return min !== null
      ? `Kwota: od ${UtilsService.formatCurrency(min)}`
      : `Kwota: do ${UtilsService.formatCurrency(max)}`;
  });

  const canClear = computed(() => activeFilterCount.value > 0 || search.value.trim() !== '');

  const pillClass = (active: boolean) =>
    active
      ? 'border-primary bg-primary/10 font-semibold text-primary'
      : 'border-surface-300 text-surface-700 hover:border-surface-400 dark:border-surface-600 dark:text-surface-300 dark:hover:border-surface-500';

  const chipClass = (active: boolean) =>
    `${pillClass(active)} inline-flex min-h-9 max-w-64 items-center gap-1.5 rounded-lg border bg-surface-0 px-3 text-sm dark:bg-surface-900`;
</script>

<template>
  <!-- Komputer -->
  <div
    v-if="!compact"
    class="flex flex-wrap items-center gap-2 rounded-2xl border border-surface-200 bg-surface-0 p-2.5 dark:border-surface-700 dark:bg-surface-900"
  >
    <IconField v-if="showSearch" class="min-w-56 flex-1">
      <InputIcon class="pi pi-search" />
      <InputText v-model="search" placeholder="Szukaj w notatkach i firmach" class="w-full" />
    </IconField>
    <div role="group" aria-label="Rodzaj" class="flex gap-1.5">
      <button
        v-for="f in TRANSACTION_FLOW_FILTERS"
        :key="f.value"
        type="button"
        class="inline-flex min-h-9 items-center rounded-full border px-3.5 text-sm transition-colors"
        :class="pillClass(flow === f.value)"
        :aria-pressed="flow === f.value"
        @click="flow = f.value"
      >
        {{ f.label }}
      </button>
    </div>
    <button
      type="button"
      :class="chipClass(selectedCategoryIds.length > 0)"
      aria-haspopup="true"
      @click="categoryPopover?.toggle($event)"
    >
      <span class="truncate">{{ categoryLabel }}</span>
      <i class="pi pi-chevron-down text-xs" aria-hidden="true" />
    </button>
    <button
      type="button"
      :class="chipClass(selectedLabelIds.length > 0)"
      aria-haspopup="true"
      @click="labelPopover?.toggle($event)"
    >
      <span class="truncate">{{ labelLabel }}</span>
      <i class="pi pi-chevron-down text-xs" aria-hidden="true" />
    </button>
    <button
      v-if="isAdmin"
      type="button"
      :class="chipClass(peopleChanged)"
      aria-haspopup="true"
      @click="peoplePopover?.toggle($event)"
    >
      <span class="truncate">{{ peopleLabel }}</span>
      <i class="pi pi-chevron-down text-xs" aria-hidden="true" />
    </button>
    <button
      type="button"
      :class="chipClass(amountMin !== null || amountMax !== null)"
      aria-haspopup="true"
      @click="amountPopover?.toggle($event)"
    >
      <span class="truncate">{{ amountLabel }}</span>
      <i class="pi pi-chevron-down text-xs" aria-hidden="true" />
    </button>
    <Button v-if="canClear" label="Wyczyść" text size="small" @click="resetFilters" />

    <Popover ref="categoryPopover">
      <Listbox
        v-model="selectedCategoryIds"
        :options="categoryOptions"
        option-label="name"
        option-value="id"
        multiple
        filter
        filter-placeholder="Szukaj kategorii"
        list-style="max-height: 18rem"
        class="w-72 border-0"
      />
    </Popover>
    <Popover ref="labelPopover">
      <Listbox
        v-model="selectedLabelIds"
        :options="labels"
        option-label="name"
        option-value="id"
        multiple
        filter
        filter-placeholder="Szukaj etykiety"
        list-style="max-height: 18rem"
        class="w-64 border-0"
      />
    </Popover>
    <Popover ref="peoplePopover">
      <Listbox
        v-model="selectedUserIds"
        :options="people"
        option-label="name"
        option-value="id"
        multiple
        class="w-60 border-0"
      />
    </Popover>
    <Popover ref="amountPopover">
      <div class="flex w-64 flex-col gap-3">
        <div class="grid grid-cols-2 gap-2">
          <label class="flex flex-col gap-1 text-sm text-surface-700 dark:text-surface-300">
            Od
            <InputNumber v-model="amountMin" mode="decimal" :min-fraction-digits="0" :max-fraction-digits="2" fluid />
          </label>
          <label class="flex flex-col gap-1 text-sm text-surface-700 dark:text-surface-300">
            Do
            <InputNumber v-model="amountMax" mode="decimal" :min-fraction-digits="0" :max-fraction-digits="2" fluid />
          </label>
        </div>
        <Button
          v-if="amountMin !== null || amountMax !== null"
          label="Usuń kwotę"
          text
          size="small"
          @click="
            amountMin = null;
            amountMax = null;
          "
        />
      </div>
    </Popover>
  </div>

  <!-- Telefon -->
  <template v-else>
    <div class="flex gap-2">
      <IconField v-if="showSearch" class="flex-1">
        <InputIcon class="pi pi-search" />
        <InputText v-model="search" placeholder="Szukaj" class="h-11 w-full" />
      </IconField>
      <Button
        :label="activeFilterCount > 0 ? `Filtry · ${activeFilterCount}` : 'Filtry'"
        icon="pi pi-sliders-h"
        :outlined="activeFilterCount === 0"
        class="h-11"
        :class="showSearch ? '' : 'w-full'"
        @click="showSheet = true"
      />
    </div>

    <Drawer
      v-model:visible="showSheet"
      position="bottom"
      header="Filtry"
      :pt="{ root: { class: 'h-auto! max-h-[85dvh] rounded-t-2xl' } }"
    >
      <div class="flex flex-col gap-4 pb-[env(safe-area-inset-bottom)]">
        <div class="grid grid-cols-3 gap-1.5">
          <button
            v-for="f in TRANSACTION_FLOW_FILTERS"
            :key="f.value"
            type="button"
            class="min-h-11 rounded-full border px-2 text-sm"
            :class="pillClass(flow === f.value)"
            :aria-pressed="flow === f.value"
            @click="flow = f.value"
          >
            {{ f.label }}
          </button>
        </div>
        <MultiSelect
          v-model="selectedCategoryIds"
          :options="categoryOptions"
          option-label="name"
          option-value="id"
          placeholder="Kategoria"
          filter
          display="chip"
          show-clear
        />
        <MultiSelect
          v-model="selectedLabelIds"
          :options="labels"
          option-label="name"
          option-value="id"
          placeholder="Etykieta"
          filter
          display="chip"
          show-clear
        />
        <MultiSelect
          v-if="isAdmin"
          v-model="selectedUserIds"
          :options="people"
          option-label="name"
          option-value="id"
          placeholder="Osoby"
          display="chip"
        />
        <div class="flex flex-col gap-1.5">
          <span class="text-sm font-semibold text-surface-700 dark:text-surface-300">Kwota</span>
          <div class="grid grid-cols-2 gap-2">
            <InputNumber v-model="amountMin" placeholder="od" mode="decimal" :max-fraction-digits="2" fluid />
            <InputNumber v-model="amountMax" placeholder="do" mode="decimal" :max-fraction-digits="2" fluid />
          </div>
        </div>
        <div class="grid grid-cols-2 gap-2">
          <Button label="Wyczyść" outlined @click="resetFilters" />
          <Button label="Pokaż wyniki" @click="showSheet = false" />
        </div>
      </div>
    </Drawer>
  </template>
</template>
