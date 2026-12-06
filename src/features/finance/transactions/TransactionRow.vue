<script setup lang="ts">
  /**
   * Wiersz transakcji: ikona kategorii, firma i notatka, kategoria z etykietami, kwota (przychód na zielono) i „⋮”.
   * `compact` (telefon): firma + „kategoria · #etykiety” pod spodem, dotknięcie = edycja.
   */
  import { computed } from 'vue';
  import type { BankTransaction } from '@/features/finance/transactions/types';
  import { UtilsService } from '@/service/UtilsService';
  import { useFirmsStore } from '@/stores/firms';
  import { getCategoryDisplay } from '@/config/transactionCategoryIcons';
  import {
    useTransactionCategoriesQuery,
    useTransactionLabelsQuery,
  } from '@/features/finance/transactions/queries/useTransactionsQueries';
  import {
    resolveTransactionCategory,
    resolveTransactionLabelName,
  } from '@/features/finance/transactions/transactionEnrichment';
  import { signedTransactionAmount } from '@/features/finance/transactions/useBankTransactionFilters';

  const props = defineProps<{ transaction: BankTransaction; compact?: boolean }>();
  const emit = defineEmits<{
    edit: [transaction: BankTransaction];
    menu: [event: Event, transaction: BankTransaction];
  }>();

  const firmStore = useFirmsStore();
  const categoriesQuery = useTransactionCategoriesQuery();
  const labelsQuery = useTransactionLabelsQuery();

  const category = computed(() =>
    resolveTransactionCategory(props.transaction.transactionCategory, categoriesQuery.data.value ?? [])
  );
  const display = computed(() => getCategoryDisplay(category.value));
  const firmName = computed(() => firmStore.getFirm(props.transaction.idFirm)?.name ?? 'Brak firmy');
  const labelNames = computed(() =>
    (props.transaction.transactionLabel ?? [])
      .map(l => resolveTransactionLabelName(l, labelsQuery.data.value ?? []))
      .filter(Boolean)
  );

  const signed = computed(() => signedTransactionAmount(props.transaction, categoriesQuery.data.value ?? []));
  const amountText = computed(
    () => `${signed.value > 0 ? '+' : '−'}${UtilsService.formatCurrency(Math.abs(signed.value))}`
  );
  const amountClass = computed(() =>
    signed.value > 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-surface-900 dark:text-surface-0'
  );

  const compactMeta = computed(() =>
    [category.value?.name ?? 'Bez kategorii', props.transaction.description, ...labelNames.value.map(l => `#${l}`)]
      .filter(Boolean)
      .join(' · ')
  );
</script>

<template>
  <!-- Telefon -->
  <button
    v-if="compact"
    type="button"
    class="flex min-h-14 w-full items-center gap-3 px-3.5 py-2.5 text-left"
    @click="emit('edit', transaction)"
  >
    <span
      aria-hidden="true"
      class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white"
      :style="{ backgroundColor: display?.backgroundColor }"
    >
      <i v-if="display?.iconClass" :class="display.iconClass" />
      <template v-else>{{ display?.initial ?? '?' }}</template>
    </span>
    <span class="flex min-w-0 flex-1 flex-col">
      <span class="flex items-center gap-1.5 truncate text-sm font-semibold text-surface-900 dark:text-surface-0">
        <span class="truncate">{{ firmName }}</span>
        <i
          v-if="transaction.boughtOnCredit"
          class="pi pi-credit-card shrink-0 text-xs text-surface-500 dark:text-surface-400"
          aria-label="Kartą kredytową"
        />
      </span>
      <span class="truncate text-xs text-surface-600 dark:text-surface-400">{{ compactMeta }}</span>
    </span>
    <span class="whitespace-nowrap text-sm font-bold tabular-nums" :class="amountClass">{{ amountText }}</span>
  </button>

  <!-- Komputer -->
  <div
    v-else
    class="grid grid-cols-[2.25rem_minmax(0,2fr)_minmax(0,1.4fr)_8.5rem_2.25rem] items-center gap-3 px-4 py-2.5"
  >
    <span
      aria-hidden="true"
      class="flex h-9 w-9 items-center justify-center rounded-full text-sm font-bold text-white"
      :style="{ backgroundColor: display?.backgroundColor }"
    >
      <i v-if="display?.iconClass" :class="display.iconClass" />
      <template v-else>{{ display?.initial ?? '?' }}</template>
    </span>
    <span class="flex min-w-0 flex-col">
      <span class="flex min-w-0 items-center gap-2">
        <button
          type="button"
          class="truncate text-left text-sm font-semibold text-surface-900 hover:text-primary dark:text-surface-0"
          @click="emit('edit', transaction)"
        >
          {{ firmName }}
        </button>
        <span
          v-if="transaction.boughtOnCredit"
          class="inline-flex shrink-0 items-center gap-1 rounded-full bg-surface-100 px-2 py-0.5 text-xs text-surface-700 dark:bg-surface-800 dark:text-surface-300"
          title="Wydatek kartą kredytową - zaksięgowany w dniu spłaty karty"
        >
          <i class="pi pi-credit-card text-[0.7rem]" aria-hidden="true" />
          kartą kredytową
        </span>
      </span>
      <span v-if="transaction.description" class="truncate text-xs text-surface-600 dark:text-surface-400">
        {{ transaction.description }}
      </span>
    </span>
    <span class="flex min-w-0 flex-col">
      <span class="truncate text-sm text-surface-800 dark:text-surface-200">{{
        category?.name ?? 'Bez kategorii'
      }}</span>
      <span v-if="labelNames.length > 0" class="truncate text-xs text-surface-600 dark:text-surface-400">
        {{ labelNames.map(l => `#${l}`).join(' ') }}
      </span>
    </span>
    <span class="text-right text-sm font-bold tabular-nums" :class="amountClass">{{ amountText }}</span>
    <Button
      icon="pi pi-ellipsis-v"
      text
      rounded
      severity="secondary"
      size="small"
      aria-label="Więcej akcji"
      aria-haspopup="true"
      @click="emit('menu', $event, transaction)"
    />
  </div>
</template>
