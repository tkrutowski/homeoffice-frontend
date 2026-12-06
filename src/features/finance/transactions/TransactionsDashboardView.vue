<script setup lang="ts">
  /**
   * Transakcje - Analiza: okres (Miesiąc / 3 miesiące / Rok / Własny), filtry, kafelki (przychody i wydatki ze
   * średnią miesięczną, bilans z % oszczędności, największa kategoria), wykres przychodów i wydatków, podział na
   * kategorie (Wydatki / Przychody) i szczegóły klikniętej kategorii pod wykresami.
   */
  import { computed, onMounted, ref } from 'vue';
  import Popover from 'primevue/popover';
  import TheMenuFinance from '@/features/finance/_shared/TheMenuFinance.vue';
  import MainPageShell from '@/components/layout/MainPageShell.vue';
  import TransactionsHeader from '@/features/finance/transactions/TransactionsHeader.vue';
  import TransactionFilterBar from '@/features/finance/transactions/TransactionFilterBar.vue';
  import TransactionRow from '@/features/finance/transactions/TransactionRow.vue';
  import TransactionActions from '@/features/finance/transactions/TransactionActions.vue';
  import AddEditTransactionDialog from '@/features/finance/transactions/AddEditTransactionDialog.vue';
  import TransactionFlowChart from '@/features/finance/transactions/dashboard/TransactionFlowChart.vue';
  import { UtilsService } from '@/service/UtilsService';
  import { useUsersStore } from '@/stores/users';
  import { useMediaQuery } from '@/composables/useMediaQuery';
  import { useBankTransactionsDashboard } from '@/features/finance/transactions/useBankTransactionsDashboard';
  import type { BankTransaction } from '@/features/finance/transactions/types';
  import type { PeriodMode } from '@/features/finance/transactions/dashboardTypes';

  const usersStore = useUsersStore();
  const isMd = useMediaQuery('(min-width: 768px)');

  const {
    filters,
    periodMode,
    customRange,
    chartGranularity,
    periodLabel,
    monthsInPeriod,
    savingsPercent,
    loadingTransactions,
    summaryIncome,
    summaryExpenses,
    summaryNetChange,
    flowChartData,
    breakdownType,
    breakdown,
    breakdownTotal,
    expenseBreakdown,
    selectedCategory,
    selectedBuckets,
    selectedTopFirms,
    selectedDays,
    selectedTransactions,
    initPeopleFilter,
    selectCategory,
    prevPeriod,
    nextPeriod,
    setCustomRange,
  } = useBankTransactionsDashboard();

  const actions = ref<InstanceType<typeof TransactionActions> | null>(null);
  const showDialog = ref(false);
  const editTransaction = ref<BankTransaction | null>(null);
  const rangePopover = ref<InstanceType<typeof Popover> | null>(null);
  const showSelectedList = ref(false);
  const SELECTED_LIST_LIMIT = 30;

  UtilsService.getTypesForFinance();

  onMounted(async () => {
    await Promise.all([
      usersStore.userNames.length === 0 ? usersStore.getUserNamesFromDb() : Promise.resolve(),
      usersStore.loggedUserName ? Promise.resolve() : usersStore.getLoggedUserNameFromDb(),
    ]);
    initPeopleFilter();
  });

  const PERIODS: { label: string; value: PeriodMode }[] = [
    { label: 'Miesiąc', value: 'month' },
    { label: '3 miesiące', value: 'quarter' },
    { label: 'Rok', value: 'year' },
    { label: 'Własny…', value: 'custom' },
  ];

  function choosePeriod(mode: PeriodMode, event: Event) {
    periodMode.value = mode;
    if (mode === 'custom') rangePopover.value?.toggle(event);
  }

  function onRangePicked(value: Date | Date[] | (Date | null)[] | null | undefined) {
    if (Array.isArray(value) && value[0] && value[1]) {
      setCustomRange(value);
      rangePopover.value?.hide();
    }
  }

  function openEdit(t: BankTransaction) {
    editTransaction.value = t;
    showDialog.value = true;
  }

  function onCategoryClick(categoryId: number | null) {
    showSelectedList.value = false;
    selectCategory(categoryId);
  }

  const money = (n: number) => UtilsService.formatCurrency(Math.abs(n)) ?? '';
  const signedMoney = (n: number) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${money(n)}`;
  const percentOf = (part: number, total: number) => (total > 0 ? Math.round((part / total) * 100) : 0);
  const transactionsLabel = (n: number) =>
    n === 1
      ? '1 transakcja'
      : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14)
        ? `${n} transakcje`
        : `${n} transakcji`;

  const topExpense = computed(() => expenseBreakdown.value[0] ?? null);
  const showAverages = computed(() => periodMode.value !== 'month');

  const selectedMax = computed(() => Math.max(1, ...selectedBuckets.value.amounts));
  const visibleSelectedDays = computed(() => {
    if (showSelectedList.value) return selectedDays.value;
    let count = 0;
    return selectedDays.value.filter(day => {
      if (count >= SELECTED_LIST_LIMIT) return false;
      count += day.items.length;
      return true;
    });
  });

  const pillClass = (active: boolean) =>
    active
      ? 'border-primary bg-primary/10 font-semibold text-primary'
      : 'border-surface-300 text-surface-700 hover:border-surface-400 dark:border-surface-600 dark:text-surface-300 dark:hover:border-surface-500';

  const cardClass =
    'flex min-w-0 flex-col gap-3 rounded-2xl border border-surface-200 bg-surface-0 p-4 dark:border-surface-700 dark:bg-surface-900';
  const tileClass =
    'flex min-w-0 flex-col gap-1 rounded-2xl border border-surface-200 bg-surface-0 p-4 dark:border-surface-700 dark:bg-surface-900';
  const tileLabelClass = 'text-sm font-medium text-surface-600 dark:text-surface-400';
  const tileValueClass = 'truncate text-xl font-bold tabular-nums md:text-2xl';
  const tileHintClass = 'text-xs text-surface-600 dark:text-surface-400';
</script>

<template>
  <AddEditTransactionDialog
    v-model:visible="showDialog"
    :edit-transaction="editTransaction"
    @update:visible="v => !v && (editTransaction = null)"
  />
  <TransactionActions ref="actions" @edit="openEdit" />

  <Popover ref="rangePopover">
    <DatePicker :model-value="customRange" selection-mode="range" inline @update:model-value="onRangePicked" />
  </Popover>

  <MainPageShell>
    <template #top>
      <TheMenuFinance />
    </template>

    <div class="mx-auto flex w-full max-w-7xl flex-col gap-4 px-4 pb-28 pt-5 md:px-6 md:py-6">
      <TransactionsHeader active="analysis">
        <div role="group" aria-label="Okres" class="flex w-full gap-1.5 overflow-x-auto md:w-auto">
          <button
            v-for="p in PERIODS"
            :key="p.value"
            type="button"
            class="inline-flex min-h-9 shrink-0 items-center rounded-full border px-3.5 text-sm transition-colors"
            :class="pillClass(periodMode === p.value)"
            :aria-pressed="periodMode === p.value"
            @click="choosePeriod(p.value, $event)"
          >
            {{ p.label }}
          </button>
        </div>
      </TransactionsHeader>

      <!-- Okres -->
      <div
        class="flex items-center justify-between rounded-xl border border-surface-200 bg-surface-0 p-0.5 md:w-fit md:gap-2 dark:border-surface-700 dark:bg-surface-900"
      >
        <Button icon="pi pi-chevron-left" text class="h-10 w-10" aria-label="Poprzedni okres" @click="prevPeriod" />
        <span class="min-w-40 text-center font-bold text-surface-900 dark:text-surface-0">{{ periodLabel }}</span>
        <Button icon="pi pi-chevron-right" text class="h-10 w-10" aria-label="Następny okres" @click="nextPeriod" />
      </div>

      <TransactionFilterBar :filters="filters" :compact="!isMd" :show-search="false" />

      <!-- Kafelki -->
      <div class="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div :class="tileClass">
          <span :class="tileLabelClass">Przychody</span>
          <span :class="tileValueClass" class="text-emerald-700 dark:text-emerald-400"
            >+{{ money(summaryIncome) }}</span
          >
          <span v-if="showAverages" :class="tileHintClass">
            średnio {{ money(summaryIncome / monthsInPeriod) }} / mies.
          </span>
        </div>
        <div :class="tileClass">
          <span :class="tileLabelClass">Wydatki</span>
          <span :class="tileValueClass" class="text-red-600 dark:text-red-400">−{{ money(summaryExpenses) }}</span>
          <span v-if="showAverages" :class="tileHintClass">
            średnio {{ money(summaryExpenses / monthsInPeriod) }} / mies.
          </span>
        </div>
        <div :class="tileClass">
          <span :class="tileLabelClass">Bilans</span>
          <span
            :class="[
              tileValueClass,
              summaryNetChange >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-600 dark:text-red-400',
            ]"
          >
            {{ signedMoney(summaryNetChange) }}
          </span>
          <span v-if="savingsPercent !== null" :class="tileHintClass" title="Bilans ÷ przychody">
            oszczędności {{ savingsPercent }}%
          </span>
        </div>
        <div :class="tileClass">
          <span :class="tileLabelClass">Największa kategoria</span>
          <span :class="tileValueClass" class="text-surface-900 dark:text-surface-0">
            {{ topExpense?.categoryName ?? '—' }}
          </span>
          <span v-if="topExpense" :class="tileHintClass">
            {{ money(topExpense.total) }} · {{ percentOf(topExpense.total, summaryExpenses) }}% wydatków
          </span>
        </div>
      </div>

      <div class="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <TransactionFlowChart
          v-model:granularity="chartGranularity"
          :data="flowChartData"
          :loading="loadingTransactions"
        />

        <!-- Kategorie -->
        <section :class="cardClass">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <h2 class="m-0 text-base font-bold text-surface-900 dark:text-surface-0">
              {{ breakdownType === 'EXPENSE' ? 'Wydatki' : 'Przychody' }} wg kategorii
            </h2>
            <SelectButton
              v-model="breakdownType"
              :options="[
                { label: 'Wydatki', value: 'EXPENSE' },
                { label: 'Przychody', value: 'INCOME' },
              ]"
              option-label="label"
              option-value="value"
              :allow-empty="false"
              size="small"
            />
          </div>
          <div v-if="loadingTransactions" class="flex flex-col gap-2">
            <Skeleton v-for="n in 6" :key="n" height="2.25rem" />
          </div>
          <p v-else-if="breakdown.length === 0" class="m-0 text-sm text-surface-600 dark:text-surface-400">
            Brak transakcji w wybranym okresie.
          </p>
          <ul v-else class="m-0 flex max-h-96 list-none flex-col gap-1 overflow-y-auto p-0">
            <li v-for="c in breakdown" :key="c.categoryId ?? 'none'">
              <button
                type="button"
                class="flex w-full flex-col gap-1 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-surface-100 dark:hover:bg-surface-800"
                :class="selectedCategory?.categoryId === c.categoryId ? 'bg-primary/10 dark:bg-primary/15' : ''"
                :aria-pressed="selectedCategory?.categoryId === c.categoryId"
                @click="onCategoryClick(c.categoryId)"
              >
                <span class="flex w-full items-center justify-between gap-2 text-sm">
                  <span class="flex min-w-0 items-center gap-2 text-surface-800 dark:text-surface-200">
                    <span class="h-2.5 w-2.5 shrink-0 rounded-full" :style="{ backgroundColor: c.color }" />
                    <span class="truncate">{{ c.categoryName }}</span>
                  </span>
                  <span class="shrink-0 tabular-nums text-surface-600 dark:text-surface-400">
                    <b class="text-surface-900 dark:text-surface-0">{{ money(c.total) }}</b>
                    · {{ percentOf(c.total, breakdownTotal) }}%
                  </span>
                </span>
                <span
                  aria-hidden="true"
                  class="h-1.5 w-full overflow-hidden rounded-full bg-surface-100 dark:bg-surface-800"
                >
                  <span
                    class="block h-full rounded-full"
                    :style="{ width: `${percentOf(c.total, breakdown[0].total)}%`, backgroundColor: c.color }"
                  />
                </span>
              </button>
            </li>
          </ul>
          <p v-if="breakdown.length > 0" class="m-0 text-xs text-surface-600 dark:text-surface-400">
            Kliknij kategorię, żeby zobaczyć szczegóły pod wykresami.
          </p>
        </section>
      </div>

      <!-- Szczegóły kategorii -->
      <section v-if="selectedCategory" :class="cardClass" aria-live="polite">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h2 class="m-0 flex items-center gap-2 text-base font-bold text-surface-900 dark:text-surface-0">
            <span class="h-3 w-3 rounded-full" :style="{ backgroundColor: selectedCategory.color }" />
            {{ selectedCategory.categoryName }} · {{ periodLabel }}
          </h2>
          <span class="flex items-center gap-2 text-sm text-surface-600 dark:text-surface-400">
            {{ transactionsLabel(selectedCategory.count) }} ·
            <b class="tabular-nums text-surface-900 dark:text-surface-0">{{ money(selectedCategory.total) }}</b>
            <Button
              icon="pi pi-times"
              text
              rounded
              size="small"
              aria-label="Zamknij szczegóły"
              @click="selectCategory(selectedCategory.categoryId)"
            />
          </span>
        </div>

        <div class="grid grid-cols-1 gap-4 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <div class="flex flex-col gap-1.5">
            <span class="text-xs font-semibold text-surface-600 dark:text-surface-400">W czasie</span>
            <div class="flex h-24 items-end gap-1" role="img" :aria-label="`${selectedCategory.categoryName} w czasie`">
              <span
                v-for="(amount, i) in selectedBuckets.amounts"
                :key="i"
                class="min-w-0 flex-1 rounded-t"
                :style="{
                  height: `${Math.max(amount > 0 ? 4 : 0, (amount / selectedMax) * 100)}%`,
                  backgroundColor: selectedCategory.color,
                }"
                :title="`${selectedBuckets.labels[i]}: ${money(amount)}`"
              />
            </div>
            <div class="flex justify-between text-xs text-surface-500 dark:text-surface-400">
              <span>{{ selectedBuckets.labels[0] }}</span>
              <span>{{ selectedBuckets.labels[selectedBuckets.labels.length - 1] }}</span>
            </div>
          </div>
          <div class="flex flex-col gap-1.5">
            <span class="text-xs font-semibold text-surface-600 dark:text-surface-400">Najczęstsze firmy</span>
            <ul class="m-0 flex list-none flex-col gap-1 p-0 text-sm">
              <li v-for="f in selectedTopFirms" :key="f.name" class="flex justify-between gap-2">
                <span class="truncate text-surface-800 dark:text-surface-200">{{ f.name }}</span>
                <span class="shrink-0 tabular-nums text-surface-600 dark:text-surface-400">
                  {{ money(f.sum) }} · {{ f.percent }}%
                </span>
              </li>
            </ul>
          </div>
        </div>

        <div
          class="flex flex-col gap-3 md:gap-0 md:overflow-hidden md:rounded-xl md:border md:border-surface-200 md:dark:border-surface-700"
        >
          <section v-for="day in visibleSelectedDays" :key="day.date" class="flex flex-col gap-1.5 md:gap-0">
            <div
              class="flex items-baseline justify-between px-1 text-sm md:border-b md:border-surface-100 md:bg-surface-50 md:px-4 md:py-2 md:dark:border-surface-800 md:dark:bg-surface-800/50"
            >
              <span class="font-bold text-surface-900 dark:text-surface-0">{{ day.label }}</span>
              <span class="tabular-nums text-surface-600 dark:text-surface-400">{{ signedMoney(day.sum) }}</span>
            </div>
            <ul
              class="m-0 list-none overflow-hidden rounded-xl border border-surface-200 p-0 md:rounded-none md:border-0 dark:border-surface-700"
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
        <Button
          v-if="!showSelectedList && selectedTransactions.length > SELECTED_LIST_LIMIT"
          :label="`Pokaż wszystkie (${selectedTransactions.length})`"
          text
          size="small"
          class="self-center"
          @click="showSelectedList = true"
        />
      </section>
    </div>
  </MainPageShell>
</template>
