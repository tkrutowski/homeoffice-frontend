<script setup lang="ts">
  import { computed, ref } from 'vue';
  import TheMenuFinance from '@/features/finance/_shared/TheMenuFinance.vue';
  import MainPageShell from '@/components/layout/MainPageShell.vue';
  import { UtilsService } from '@/service/UtilsService';
  import { useAuthorizationStore } from '@/stores/authorization';
  import { useFinancePerson } from '@/features/finance/_shared/useFinancePerson';
  import FinancePersonPills from '@/features/finance/_shared/FinancePersonPills.vue';
  import { usePaymentsByStatusYearQuery } from '@/features/finance/payments/queries/usePaymentsQueries';
  import { PaymentStatus } from '@/features/finance/payments/types';
  import {
    collectMonthInstallments,
    groupMonthInstallments,
    summarizeMonthInstallments,
    type MonthInstallment,
  } from '@/features/finance/payments/monthPayments';
  import MonthInstallmentList from '@/features/finance/payments/MonthInstallmentList.vue';
  import PayInstallmentDialog from '@/features/finance/payments/PayInstallmentDialog.vue';
  import { useLoanProposalsListQuery } from '@/features/finance/loanProposals/queries/useLoanProposalsQueries';
  import { LoanProposalStatus } from '@/features/finance/loanProposals/types';
  import CardsToPayCard from '@/features/finance/home/CardsToPayCard.vue';
  import MonthTransactionsCard from '@/features/finance/home/MonthTransactionsCard.vue';
  import FinanceYearCharts from '@/features/finance/home/FinanceYearCharts.vue';

  /**
   * Tablica Finansów: co trzeba zapłacić w tym miesiącu (raty kredytów i opłat z „Zapłać”), karty do spłaty,
   * transakcje miesiąca, a pod spodem rok - sumy do spłaty i wykresy. Domyślnie dane zalogowanego; przy uprawnieniach
   * do danych wszystkich pigułki z wyborem osoby.
   */
  UtilsService.getTypesForFinance();

  const authorizationStore = useAuthorizationStore();
  const canPayments = computed(() => authorizationStore.hasAccessFinancePayment);
  const canLoans = computed(() => authorizationStore.hasAccessFinanceLoan);
  const canFees = computed(() => authorizationStore.hasAccessFinanceFee);
  const canPurchases = computed(() => authorizationStore.hasAccessFinancePurchase);
  const canProposals = computed(() => canLoans.value || canPurchases.value);

  /**
   * Tablica łączy płatności, kredyty, opłaty i zakupy - każde z własnym uprawnieniem *_READ_ALL / WRITE_ALL.
   * Inną osobę można wybrać tylko z kompletem (inaczej część zapytań kończyłaby się 403).
   */
  const canViewOthers = computed(
    () =>
      authorizationStore.hasAccessFinancePaymentReadAll &&
      authorizationStore.hasAccessFinanceLoanReadAll &&
      authorizationStore.hasAccessFinanceFeeReadAll &&
      authorizationStore.hasAccessFinancePurchaseWriteAll
  );
  const { personId, isMe, options: personOptions, showPills, select: selectPerson } = useFinancePerson(canViewOthers);

  // ===== Bieżący miesiąc =====
  const today = new Date();
  const monthName = today.toLocaleDateString('pl-PL', { month: 'long' });
  const monthLabel = today.toLocaleDateString('pl-PL', { month: 'long', year: 'numeric' });

  // Ten sam klucz co karta Finansów na stronie głównej i widok Płatności - bez dodatkowych zapytań.
  const paymentsQuery = usePaymentsByStatusYearQuery(
    { status: PaymentStatus.ALL, year: today.getFullYear() },
    canPayments
  );
  const personPayments = computed(() =>
    personId.value == null ? [] : (paymentsQuery.data.value?.get(String(personId.value)) ?? [])
  );
  const monthItems = computed(() =>
    collectMonthInstallments(personPayments.value, today.getFullYear(), today.getMonth(), today)
  );
  const groups = computed(() => groupMonthInstallments(monthItems.value));
  const summary = computed(() => summarizeMonthInstallments(monthItems.value));
  const paidPercent = computed(() =>
    summary.value.total > 0 ? Math.round((summary.value.paidCount / summary.value.total) * 100) : 0
  );
  const loadingPayments = computed(() => paymentsQuery.isPending.value || personId.value == null);

  const shortDate = (date: Date) => date.toLocaleDateString('pl-PL', { day: 'numeric', month: 'short' });
  const positionsLabel = (n: number) => (n === 1 ? '1 pozycja' : n > 1 && n < 5 ? `${n} pozycje` : `${n} pozycji`);

  // ===== Zapłać =====
  const payDialog = ref<InstanceType<typeof PayInstallmentDialog> | null>(null);
  const canPay = (item: MonthInstallment) => (item.payment.paymentType === 'LOAN' ? canLoans.value : canFees.value);
  const pay = (item: MonthInstallment) => payDialog.value?.open(item.payment, item.installment);

  // ===== Propozycje z e-maila =====
  const loanProposalsQuery = useLoanProposalsListQuery(LoanProposalStatus.EXTRACTED, canProposals);
  const proposalsCount = computed(() => loanProposalsQuery.data.value?.length ?? 0);
  const proposalsLabel = computed(() => {
    const n = proposalsCount.value;
    if (n === 1) return 'nową propozycję z e-maila';
    if (n >= 2 && n <= 4) return 'nowe propozycje z e-maila';
    return 'nowych propozycji z e-maila';
  });

  const tileClass =
    'flex flex-col gap-1.5 rounded-2xl border border-surface-200 bg-surface-0 p-4 dark:border-surface-700 dark:bg-surface-900';
  const tileLabelClass = 'text-sm font-medium text-surface-600 dark:text-surface-400';
  const tileValueClass = 'text-2xl font-bold tabular-nums text-surface-900 dark:text-surface-0 md:text-[26px]';
  const tileHintClass = 'text-xs text-surface-600 dark:text-surface-400';
</script>

<template>
  <PayInstallmentDialog ref="payDialog" />

  <MainPageShell>
    <template #top>
      <TheMenuFinance />
    </template>

    <div class="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-5 md:px-6 md:py-6">
      <!-- Nagłówek -->
      <div class="flex flex-wrap items-end justify-between gap-3">
        <div class="flex flex-col gap-0.5">
          <h1 class="m-0 hidden text-2xl font-bold tracking-tight text-surface-900 md:block dark:text-surface-0">
            Finanse
          </h1>
          <p class="m-0 text-sm capitalize text-surface-600 dark:text-surface-400">{{ monthLabel }}</p>
        </div>
        <FinancePersonPills v-if="showPills" :options="personOptions" :selected="personId" @select="selectPerson" />
      </div>

      <!-- Propozycje z e-maila -->
      <router-link
        v-if="proposalsCount > 0"
        :to="{ name: 'LoanProposals' }"
        class="flex items-center justify-between gap-3 rounded-xl border border-primary/30 bg-primary/5 p-4 transition-colors hover:bg-primary/10 dark:border-primary/40 dark:bg-primary/10 dark:hover:bg-primary/15"
      >
        <span class="flex items-center gap-3 text-sm font-medium text-surface-900 dark:text-surface-0">
          <i class="pi pi-envelope text-primary" aria-hidden="true" />
          Masz {{ proposalsCount }} {{ proposalsLabel }} do przejrzenia
        </span>
        <i class="pi pi-arrow-right text-primary" aria-hidden="true" />
      </router-link>

      <!-- Kafelki miesiąca -->
      <div v-if="canPayments" class="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <template v-if="loadingPayments">
          <div v-for="n in 4" :key="n" :class="tileClass">
            <Skeleton width="60%" height="0.9rem" />
            <Skeleton width="80%" height="1.8rem" />
            <Skeleton width="50%" height="0.75rem" />
          </div>
        </template>
        <template v-else>
          <div :class="tileClass">
            <span :class="tileLabelClass">Do zapłaty w tym miesiącu</span>
            <span :class="tileValueClass">{{ UtilsService.formatCurrency(summary.toPayAmount) }}</span>
            <span :class="tileHintClass">
              {{ summary.toPayCount > 0 ? positionsLabel(summary.toPayCount) : 'wszystko zapłacone' }}
            </span>
          </div>
          <div :class="tileClass">
            <span :class="tileLabelClass">Opłacono</span>
            <span :class="tileValueClass">{{ summary.paidCount }} z {{ summary.total }}</span>
            <div
              class="h-1.5 overflow-hidden rounded-full bg-surface-200 dark:bg-surface-700"
              role="progressbar"
              aria-label="Opłacone w tym miesiącu"
              :aria-valuenow="paidPercent"
              aria-valuemin="0"
              aria-valuemax="100"
            >
              <div class="h-full rounded-full bg-green-600 dark:bg-green-500" :style="{ width: `${paidPercent}%` }" />
            </div>
            <span :class="tileHintClass">{{ UtilsService.formatCurrency(summary.paidAmount) }} zapłacone</span>
          </div>
          <div
            :class="
              summary.overdueCount > 0
                ? 'flex flex-col gap-1.5 rounded-2xl border border-red-200 bg-red-50 p-4 dark:border-red-900 dark:bg-red-950/40'
                : tileClass
            "
          >
            <span
              class="text-sm font-medium"
              :class="
                summary.overdueCount > 0 ? 'text-red-700 dark:text-red-300' : 'text-surface-600 dark:text-surface-400'
              "
            >
              Po terminie
            </span>
            <span :class="[tileValueClass, summary.overdueCount > 0 ? 'text-red-600! dark:text-red-400!' : '']">
              {{ UtilsService.formatCurrency(summary.overdueAmount) }}
            </span>
            <span
              class="text-xs"
              :class="
                summary.overdueCount > 0 ? 'text-red-700 dark:text-red-300' : 'text-surface-600 dark:text-surface-400'
              "
            >
              {{ summary.overdueCount > 0 ? positionsLabel(summary.overdueCount) : 'brak zaległości' }}
            </span>
          </div>
          <div :class="tileClass">
            <span :class="tileLabelClass">Najbliższy termin</span>
            <template v-if="summary.next">
              <span :class="tileValueClass">{{ shortDate(summary.next.deadline) }}</span>
              <span :class="tileHintClass" class="truncate">
                {{ summary.next.payment.name }} · {{ UtilsService.formatCurrency(summary.next.amount) }}
              </span>
            </template>
            <template v-else>
              <span :class="tileValueClass">—</span>
              <span :class="tileHintClass">brak w tym miesiącu</span>
            </template>
          </div>
        </template>
      </div>

      <!-- Płatności miesiąca + karty i transakcje -->
      <div class="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <section v-if="canPayments" class="flex min-w-0 flex-col gap-3" aria-labelledby="month-payments-title">
          <div class="flex items-baseline justify-between gap-3">
            <h2 id="month-payments-title" class="m-0 text-lg font-bold text-surface-900 dark:text-surface-0">
              Płatności · {{ monthName }}
            </h2>
            <router-link :to="{ name: 'Payments' }" class="text-sm font-semibold text-primary hover:underline">
              Wszystkie płatności
            </router-link>
          </div>
          <div v-if="loadingPayments" class="flex flex-col gap-2">
            <Skeleton v-for="n in 4" :key="n" height="3.5rem" />
          </div>
          <p
            v-else-if="groups.length === 0"
            class="m-0 rounded-xl border border-dashed border-surface-300 p-6 text-center text-sm text-surface-600 dark:border-surface-600 dark:text-surface-400"
          >
            {{ isMe ? 'Nie masz' : 'Brak' }} rat kredytów ani opłat w tym miesiącu.
          </p>
          <MonthInstallmentList v-else :groups="groups" :can-pay="canPay" @pay="pay" />
        </section>

        <div v-if="canPurchases" class="flex min-w-0 flex-col gap-4">
          <CardsToPayCard :person-id="personId" />
          <MonthTransactionsCard :person-id="personId" />
        </div>
      </div>

      <div class="h-px bg-surface-200 dark:bg-surface-700" />

      <FinanceYearCharts
        :person-id="personId"
        :can-loans="canLoans"
        :can-fees="canFees"
        :can-purchases="canPurchases"
      />
    </div>
  </MainPageShell>
</template>
