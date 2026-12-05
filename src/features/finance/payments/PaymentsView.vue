<script setup lang="ts">
  import { computed, ref, watch } from 'vue';
  import TheMenuFinance from '@/features/finance/_shared/TheMenuFinance.vue';
  import MainPageShell from '@/components/layout/MainPageShell.vue';
  import { UtilsService } from '@/service/UtilsService';
  import { TranslationService } from '@/service/TranslationService';
  import { useAuthorizationStore } from '@/stores/authorization';
  import { useMediaQuery } from '@/composables/useMediaQuery';
  import { useFinancePerson } from '@/features/finance/_shared/useFinancePerson';
  import FinancePersonPills from '@/features/finance/_shared/FinancePersonPills.vue';
  import { usePaymentsByStatusYearQuery } from '@/features/finance/payments/queries/usePaymentsQueries';
  import { PaymentStatus, type Installment, type Payment } from '@/features/finance/payments/types';
  import {
    collectMonthInstallments,
    groupMonthInstallments,
    summarizeMonthInstallments,
    type MonthInstallment,
  } from '@/features/finance/payments/monthPayments';
  import MonthSummaryTiles from '@/features/finance/payments/MonthSummaryTiles.vue';
  import MonthInstallmentList from '@/features/finance/payments/MonthInstallmentList.vue';
  import YearMonthsBars from '@/features/finance/payments/YearMonthsBars.vue';
  import PaymentsYearGrid from '@/features/finance/payments/PaymentsYearGrid.vue';
  import PayInstallmentDialog from '@/features/finance/payments/PayInstallmentDialog.vue';
  import PaymentStatusConfirm from '@/features/finance/payments/PaymentStatusConfirm.vue';

  /**
   * Płatności (raty kredytów i opłat). Widok „Miesiąc” (domyślny, na telefonie jedyny): kafelki, raty w grupach
   * Po terminie / Do zapłaty / Opłacone (w grupie rosnąco wg dnia płatności) i „Rok w skrócie”. Widok „Rok” (od lg):
   * siatka 12 miesięcy z filtrem statusu płatności (domyślnie „Do zapłaty”) i grupowaniem Kredyty / Opłaty.
   * Domyślnie dane zalogowanego; z FINANCE_PAYMENT_READ_ALL pigułki z wyborem osoby.
   */
  UtilsService.getTypesForFinance();

  type PaymentsViewMode = 'month' | 'year';
  type YearFilter = PaymentStatus.TO_PAY | PaymentStatus.PAID | PaymentStatus.ALL;

  const VIEW_KEY = 'financePaymentsView';
  const FILTER_KEY = 'financePaymentsYearFilter';
  const GROUPED_KEY = 'financePaymentsYearGrouped';

  const authorizationStore = useAuthorizationStore();
  const {
    personId,
    isMe,
    options: personOptions,
    showPills,
    select: selectPerson,
  } = useFinancePerson(() => authorizationStore.hasAccessFinancePaymentReadAll);

  // ===== Widok, rok, miesiąc =====
  const isLg = useMediaQuery('(min-width: 1024px)');
  const view = ref<PaymentsViewMode>(localStorage.getItem(VIEW_KEY) === 'year' ? 'year' : 'month');
  const effectiveView = computed<PaymentsViewMode>(() => (isLg.value ? view.value : 'month'));
  watch(view, value => localStorage.setItem(VIEW_KEY, value));

  const today = new Date();
  const year = ref(today.getFullYear());
  const month = ref(today.getMonth());
  const isCurrentMonth = computed(() => year.value === today.getFullYear() && month.value === today.getMonth());
  const monthLabel = computed(() => `${TranslationService.translateMonth(month.value + 1)} ${year.value}`);

  function shiftMonth(delta: number) {
    const date = new Date(year.value, month.value + delta, 1);
    year.value = date.getFullYear();
    month.value = date.getMonth();
  }
  function goToday() {
    year.value = today.getFullYear();
    month.value = today.getMonth();
  }
  function selectMonth(m: number) {
    month.value = m;
  }

  const YEAR_FILTERS: { value: YearFilter; label: string }[] = [
    { value: PaymentStatus.TO_PAY, label: 'Do zapłaty' },
    { value: PaymentStatus.PAID, label: 'Spłacone' },
    { value: PaymentStatus.ALL, label: 'Wszystkie' },
  ];
  const savedFilter = localStorage.getItem(FILTER_KEY);
  const yearFilter = ref<YearFilter>(YEAR_FILTERS.find(f => f.value === savedFilter)?.value ?? PaymentStatus.TO_PAY);
  watch(yearFilter, value => localStorage.setItem(FILTER_KEY, value));
  const grouped = ref(localStorage.getItem(GROUPED_KEY) !== 'false');
  watch(grouped, value => localStorage.setItem(GROUPED_KEY, String(value)));

  // ===== Dane =====
  // Miesiąc zawsze ze wszystkimi płatnościami (ten sam klucz co Tablica); rok - z filtrem statusu kredytu / opłaty.
  const paymentsQuery = usePaymentsByStatusYearQuery(() => ({
    status: effectiveView.value === 'year' ? yearFilter.value : PaymentStatus.ALL,
    year: year.value,
  }));
  const personPayments = computed<Payment[]>(() =>
    personId.value == null ? [] : (paymentsQuery.data.value?.get(String(personId.value)) ?? [])
  );
  const loading = computed(() => paymentsQuery.isPending.value || personId.value == null);

  const monthItems = computed(() => collectMonthInstallments(personPayments.value, year.value, month.value, today));
  const groups = computed(() => groupMonthInstallments(monthItems.value));
  const summary = computed(() => summarizeMonthInstallments(monthItems.value));
  const toPayLabel = computed(() =>
    isCurrentMonth.value ? 'Do zapłaty w tym miesiącu' : `Do zapłaty · ${monthLabel.value.toLowerCase()}`
  );

  // ===== Akcje =====
  const canPayPayment = (payment: Payment) =>
    payment.paymentType === 'LOAN' ? authorizationStore.hasAccessFinanceLoan : authorizationStore.hasAccessFinanceFee;
  const canPayItem = (item: MonthInstallment) => canPayPayment(item.payment);

  const payDialog = ref<InstanceType<typeof PayInstallmentDialog> | null>(null);
  const statusConfirm = ref<InstanceType<typeof PaymentStatusConfirm> | null>(null);
  const payInstallment = (payment: Payment, installment: Installment) => payDialog.value?.open(payment, installment);
  const payItem = (item: MonthInstallment) => payInstallment(item.payment, item.installment);
  const changeStatus = (payment: Payment) => statusConfirm.value?.ask(payment);

  const segmentClass = (active: boolean) =>
    active
      ? 'bg-surface-0 font-semibold text-surface-900 shadow-sm dark:bg-surface-700 dark:text-surface-0'
      : 'font-medium text-surface-600 hover:text-surface-900 dark:text-surface-400 dark:hover:text-surface-0';
  const filterClass = (active: boolean) =>
    active
      ? 'border-primary bg-primary/10 font-semibold text-primary'
      : 'border-surface-300 text-surface-700 hover:border-surface-400 dark:border-surface-600 dark:text-surface-300 dark:hover:border-surface-500';
</script>

<template>
  <PayInstallmentDialog ref="payDialog" />
  <PaymentStatusConfirm ref="statusConfirm" />

  <MainPageShell>
    <template #top>
      <TheMenuFinance />
    </template>

    <div class="mx-auto flex w-full max-w-7xl flex-col gap-5 px-4 py-5 md:px-6 md:py-6">
      <!-- Nagłówek -->
      <div class="flex flex-wrap items-center gap-3">
        <h1 class="m-0 hidden text-2xl font-bold tracking-tight text-surface-900 md:block dark:text-surface-0">
          Płatności
        </h1>
        <div
          v-if="isLg"
          role="group"
          aria-label="Widok"
          class="flex rounded-xl bg-surface-200 p-0.5 dark:bg-surface-800"
        >
          <button
            type="button"
            class="rounded-lg px-4 py-1.5 text-sm transition-colors"
            :class="segmentClass(view === 'month')"
            :aria-pressed="view === 'month'"
            @click="view = 'month'"
          >
            Miesiąc
          </button>
          <button
            type="button"
            class="rounded-lg px-4 py-1.5 text-sm transition-colors"
            :class="segmentClass(view === 'year')"
            :aria-pressed="view === 'year'"
            @click="view = 'year'"
          >
            Rok
          </button>
        </div>
        <span class="hidden flex-1 md:block" />
        <FinancePersonPills
          v-if="showPills"
          class="order-last w-full md:order-none md:w-auto"
          :options="personOptions"
          :selected="personId"
          @select="selectPerson"
        />

        <!-- Nawigacja miesiąca / roku -->
        <div
          class="flex w-full items-center justify-between rounded-xl border border-surface-200 bg-surface-0 p-0.5 md:w-auto dark:border-surface-700 dark:bg-surface-900"
        >
          <template v-if="effectiveView === 'month'">
            <Button icon="pi pi-chevron-left" text rounded aria-label="Poprzedni miesiąc" @click="shiftMonth(-1)" />
            <span class="min-w-36 text-center text-[15px] font-semibold text-surface-900 dark:text-surface-0">
              {{ monthLabel }}
            </span>
            <Button icon="pi pi-chevron-right" text rounded aria-label="Następny miesiąc" @click="shiftMonth(1)" />
          </template>
          <template v-else>
            <Button icon="pi pi-chevron-left" text rounded aria-label="Poprzedni rok" @click="year--" />
            <span
              class="min-w-16 text-center text-[15px] font-semibold tabular-nums text-surface-900 dark:text-surface-0"
            >
              {{ year }}
            </span>
            <Button icon="pi pi-chevron-right" text rounded aria-label="Następny rok" @click="year++" />
          </template>
        </div>
        <Button
          v-if="effectiveView === 'month' ? !isCurrentMonth : year !== today.getFullYear()"
          :label="effectiveView === 'month' ? 'Bieżący miesiąc' : 'Bieżący rok'"
          text
          size="small"
          @click="goToday"
        />
      </div>

      <!-- ===== MIESIĄC ===== -->
      <template v-if="effectiveView === 'month'">
        <MonthSummaryTiles :summary="summary" :loading="loading" :to-pay-label="toPayLabel" />

        <div class="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <section class="flex min-w-0 flex-col gap-3" aria-label="Raty miesiąca">
            <div v-if="loading" class="flex flex-col gap-2">
              <Skeleton v-for="n in 5" :key="n" height="3.5rem" />
            </div>
            <p
              v-else-if="groups.length === 0"
              class="m-0 rounded-xl border border-dashed border-surface-300 p-6 text-center text-sm text-surface-600 dark:border-surface-600 dark:text-surface-400"
            >
              {{ isMe ? 'Nie masz' : 'Brak' }} rat kredytów ani opłat w tym miesiącu.
            </p>
            <MonthInstallmentList
              v-else
              :groups="groups"
              :can-pay="canPayItem"
              @pay="payItem"
              @status="item => changeStatus(item.payment)"
            />
          </section>

          <YearMonthsBars
            v-if="!loading"
            class="self-start"
            :payments="personPayments"
            :year="year"
            :month="month"
            :can-show-year="isLg"
            @select="selectMonth"
            @show-year="view = 'year'"
          />
        </div>
      </template>

      <!-- ===== ROK ===== -->
      <template v-else>
        <div class="flex flex-wrap items-center gap-4">
          <div role="group" aria-label="Status płatności" class="flex gap-1.5">
            <button
              v-for="filter in YEAR_FILTERS"
              :key="filter.value"
              type="button"
              class="inline-flex min-h-9 items-center rounded-full border px-3.5 text-sm transition-colors"
              :class="filterClass(yearFilter === filter.value)"
              :aria-pressed="yearFilter === filter.value"
              @click="yearFilter = filter.value"
            >
              {{ filter.label }}
            </button>
          </div>
          <label class="flex cursor-pointer items-center gap-2 text-sm text-surface-700 dark:text-surface-300">
            <Checkbox v-model="grouped" binary input-id="payments-grouped" />
            Grupuj: kredyty / opłaty
          </label>
        </div>

        <div v-if="loading" class="flex flex-col gap-2">
          <Skeleton v-for="n in 6" :key="n" height="2.75rem" />
        </div>
        <p
          v-else-if="personPayments.length === 0"
          class="m-0 rounded-xl border border-dashed border-surface-300 p-6 text-center text-sm text-surface-600 dark:border-surface-600 dark:text-surface-400"
        >
          Brak płatności w {{ year }} dla wybranego filtra.
        </p>
        <PaymentsYearGrid
          v-else
          :payments="personPayments"
          :year="year"
          :grouped="grouped"
          :can-pay="canPayPayment"
          @pay="payInstallment"
          @status="changeStatus"
        />
      </template>
    </div>
  </MainPageShell>
</template>
