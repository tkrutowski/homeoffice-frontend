<script setup lang="ts">
  /**
   * Transakcje - Lista miesiąca: przełącznik miesiąca, kafelki (przychody, wydatki, bilans, zakupy kartami),
   * filtry (`TransactionFilterBar`), dni z sumą i wiersze `TransactionRow`. Telefon: zwarte podsumowanie,
   * filtry w arkuszu, pływające „+”.
   */
  import { onMounted, ref } from 'vue';
  import Popover from 'primevue/popover';
  import TheMenuFinance from '@/features/finance/_shared/TheMenuFinance.vue';
  import MainPageShell from '@/components/layout/MainPageShell.vue';
  import TransactionsHeader from '@/features/finance/transactions/TransactionsHeader.vue';
  import TransactionFilterBar from '@/features/finance/transactions/TransactionFilterBar.vue';
  import TransactionRow from '@/features/finance/transactions/TransactionRow.vue';
  import TransactionActions from '@/features/finance/transactions/TransactionActions.vue';
  import AddEditTransactionDialog from '@/features/finance/transactions/AddEditTransactionDialog.vue';
  import BankCsvImportControl from '@/features/finance/transactions/BankCsvImportControl.vue';
  import { UtilsService } from '@/service/UtilsService';
  import { useUsersStore } from '@/stores/users';
  import { useMediaQuery } from '@/composables/useMediaQuery';
  import { useBankTransactionsView } from '@/features/finance/transactions/useBankTransactionsView';
  import type { BankTransaction } from '@/features/finance/transactions/types';

  const usersStore = useUsersStore();
  const isMd = useMediaQuery('(min-width: 768px)');

  const {
    filters,
    selectedMonth,
    monthLabel,
    days,
    loadingTransactions,
    summaryIncome,
    summaryExpenses,
    summaryNetChange,
    purchasesCardSum,
    loadingPurchasesSum,
    activeFilterCount,
    search,
    initPeopleFilter,
    resetFilters,
    loadPurchasesSum,
    prevMonth,
    nextMonth,
    setMonthFromDate,
  } = useBankTransactionsView();

  const actions = ref<InstanceType<typeof TransactionActions> | null>(null);
  const showDialog = ref(false);
  const editTransaction = ref<BankTransaction | null>(null);
  const monthPopover = ref<InstanceType<typeof Popover> | null>(null);
  const monthPickerDate = ref<Date>(new Date());

  UtilsService.getTypesForFinance();

  onMounted(async () => {
    await Promise.all([
      usersStore.userNames.length === 0 ? usersStore.getUserNamesFromDb() : Promise.resolve(),
      usersStore.loggedUserName ? Promise.resolve() : usersStore.getLoggedUserNameFromDb(),
    ]);
    initPeopleFilter();
  });

  function openAdd() {
    editTransaction.value = null;
    showDialog.value = true;
  }

  function openEdit(t: BankTransaction) {
    editTransaction.value = t;
    showDialog.value = true;
  }

  function toggleMonthPicker(event: Event) {
    monthPickerDate.value = selectedMonth.value;
    monthPopover.value?.toggle(event);
  }

  function pickMonth(d: Date | Date[] | (Date | null)[] | null | undefined) {
    if (d instanceof Date) setMonthFromDate(d);
    monthPopover.value?.hide();
  }

  const money = (n: number) => UtilsService.formatCurrency(Math.abs(n)) ?? '';
  const signedMoney = (n: number) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${money(n)}`;
  const netClass = (n: number) =>
    n >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-600 dark:text-red-400';

  const tileClass =
    'flex min-w-0 flex-col gap-1 rounded-2xl border border-surface-200 bg-surface-0 p-4 dark:border-surface-700 dark:bg-surface-900';
  const tileLabelClass = 'text-sm font-medium text-surface-600 dark:text-surface-400';
  const tileValueClass = 'text-2xl font-bold tabular-nums';
</script>

<template>
  <AddEditTransactionDialog
    v-model:visible="showDialog"
    :edit-transaction="editTransaction"
    @update:visible="v => !v && (editTransaction = null)"
  />
  <TransactionActions ref="actions" @edit="openEdit" />

  <Popover ref="monthPopover">
    <DatePicker :model-value="monthPickerDate" view="month" inline @update:model-value="pickMonth" />
  </Popover>

  <MainPageShell>
    <template #top>
      <TheMenuFinance />
    </template>

    <div class="mx-auto flex w-full max-w-7xl flex-col gap-4 px-4 pb-28 pt-5 md:px-6 md:py-6">
      <TransactionsHeader active="list">
        <div v-if="isMd" class="flex items-center gap-1">
          <Button icon="pi pi-chevron-left" text rounded aria-label="Poprzedni miesiąc" @click="prevMonth" />
          <button
            type="button"
            class="min-w-36 rounded-lg px-2 py-1.5 text-center font-semibold text-surface-900 hover:bg-surface-100 dark:text-surface-0 dark:hover:bg-surface-800"
            aria-haspopup="true"
            @click="toggleMonthPicker"
          >
            {{ monthLabel }}
          </button>
          <Button icon="pi pi-chevron-right" text rounded aria-label="Następny miesiąc" @click="nextMonth" />
        </div>
        <BankCsvImportControl
          v-if="isMd"
          label="Import z CSV"
          @transactions-saved="loadPurchasesSum"
          @purchases-saved="loadPurchasesSum"
        />
        <Button v-if="isMd" label="Nowa transakcja" icon="pi pi-plus" @click="openAdd" />
      </TransactionsHeader>

      <!-- Miesiąc: telefon -->
      <div
        v-if="!isMd"
        class="flex items-center justify-between rounded-xl border border-surface-200 bg-surface-0 p-0.5 dark:border-surface-700 dark:bg-surface-900"
      >
        <Button icon="pi pi-chevron-left" text class="h-11 w-11" aria-label="Poprzedni miesiąc" @click="prevMonth" />
        <button
          type="button"
          class="font-bold text-surface-900 dark:text-surface-0"
          aria-haspopup="true"
          @click="toggleMonthPicker"
        >
          {{ monthLabel }}
        </button>
        <Button icon="pi pi-chevron-right" text class="h-11 w-11" aria-label="Następny miesiąc" @click="nextMonth" />
      </div>

      <!-- Podsumowanie -->
      <div v-if="isMd" class="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div :class="tileClass">
          <span :class="tileLabelClass">Przychody</span>
          <span :class="tileValueClass" class="text-emerald-700 dark:text-emerald-400">
            +{{ money(summaryIncome) }}
          </span>
        </div>
        <div :class="tileClass">
          <span :class="tileLabelClass">Wydatki</span>
          <span :class="tileValueClass" class="text-red-600 dark:text-red-400">−{{ money(summaryExpenses) }}</span>
        </div>
        <div :class="tileClass">
          <span :class="tileLabelClass">Bilans miesiąca</span>
          <span :class="[tileValueClass, netClass(summaryNetChange)]">{{ signedMoney(summaryNetChange) }}</span>
        </div>
        <div :class="tileClass">
          <span :class="tileLabelClass">Zakupy kartami</span>
          <span :class="tileValueClass" class="text-surface-900 dark:text-surface-0">
            <i v-if="loadingPurchasesSum" class="pi pi-spin pi-spinner text-base" aria-label="Wczytywanie" />
            <template v-else>{{ money(purchasesCardSum) }}</template>
          </span>
          <span class="text-xs text-surface-600 dark:text-surface-400">w transakcjach w dniu spłaty karty</span>
        </div>
      </div>
      <div
        v-else
        class="grid grid-cols-3 gap-2 rounded-2xl border border-surface-200 bg-surface-0 p-3.5 dark:border-surface-700 dark:bg-surface-900"
      >
        <div class="flex min-w-0 flex-col">
          <span class="text-xs text-surface-600 dark:text-surface-400">Przychody</span>
          <span class="truncate text-sm font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
            +{{ money(summaryIncome) }}
          </span>
        </div>
        <div class="flex min-w-0 flex-col">
          <span class="text-xs text-surface-600 dark:text-surface-400">Wydatki</span>
          <span class="truncate text-sm font-bold tabular-nums text-red-600 dark:text-red-400">
            −{{ money(summaryExpenses) }}
          </span>
        </div>
        <div class="flex min-w-0 flex-col">
          <span class="text-xs text-surface-600 dark:text-surface-400">Bilans</span>
          <span class="truncate text-sm font-bold tabular-nums" :class="netClass(summaryNetChange)">
            {{ signedMoney(summaryNetChange) }}
          </span>
        </div>
      </div>

      <TransactionFilterBar :filters="filters" :compact="!isMd" />

      <!-- Lista -->
      <div v-if="loadingTransactions" class="flex flex-col gap-2">
        <Skeleton v-for="n in 8" :key="n" height="3.25rem" />
      </div>
      <div
        v-else-if="days.length === 0"
        class="flex flex-col items-center gap-3 rounded-xl border border-dashed border-surface-300 p-8 text-center text-sm text-surface-600 dark:border-surface-600 dark:text-surface-400"
      >
        {{
          activeFilterCount > 0 || search ? 'Brak transakcji dla wybranych filtrów.' : 'Brak transakcji w tym miesiącu.'
        }}
        <Button v-if="activeFilterCount > 0 || search" label="Wyczyść filtry" text size="small" @click="resetFilters" />
      </div>
      <div
        v-else
        class="flex flex-col gap-4 md:gap-0 md:overflow-hidden md:rounded-2xl md:border md:border-surface-200 md:bg-surface-0 md:dark:border-surface-700 md:dark:bg-surface-900"
      >
        <section v-for="day in days" :key="day.date" class="flex flex-col gap-1.5 md:gap-0">
          <div
            class="flex items-baseline justify-between px-1 text-sm md:border-b md:border-surface-100 md:bg-surface-50 md:px-4 md:py-2 md:dark:border-surface-800 md:dark:bg-surface-800/50"
          >
            <span class="font-bold text-surface-900 dark:text-surface-0">{{ day.label }}</span>
            <span
              class="font-semibold tabular-nums"
              :class="day.sum > 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-surface-600 dark:text-surface-400'"
            >
              {{ signedMoney(day.sum) }}
            </span>
          </div>
          <ul
            class="m-0 list-none overflow-hidden rounded-xl border border-surface-200 bg-surface-0 p-0 md:rounded-none md:border-0 md:bg-transparent dark:border-surface-700 dark:bg-surface-900 md:dark:bg-transparent"
          >
            <li
              v-for="t in day.items"
              :key="t.id"
              class="border-t border-surface-100 first:border-t-0 dark:border-surface-800"
            >
              <TransactionRow
                :transaction="t"
                :compact="!isMd"
                @edit="openEdit"
                @menu="(e, tx) => actions?.openMenu(e, tx)"
              />
            </li>
          </ul>
        </section>
      </div>
    </div>

    <Button
      v-if="!isMd"
      icon="pi pi-plus"
      aria-label="Nowa transakcja"
      class="fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom))] right-4 z-20 h-14 w-14 rounded-2xl shadow-lg"
      @click="openAdd"
    />
  </MainPageShell>
</template>
