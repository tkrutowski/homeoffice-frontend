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
  import PaymentStatusConfirm from '@/features/finance/payments/PaymentStatusConfirm.vue';
  import MonthSummaryTiles from '@/features/finance/payments/MonthSummaryTiles.vue';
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
  const loadingPayments = computed(() => paymentsQuery.isPending.value || personId.value == null);

  // ===== Zapłać =====
  const payDialog = ref<InstanceType<typeof PayInstallmentDialog> | null>(null);
  const canPay = (item: MonthInstallment) => (item.payment.paymentType === 'LOAN' ? canLoans.value : canFees.value);
  const pay = (item: MonthInstallment) => payDialog.value?.open(item.payment, item.installment);
  const statusConfirm = ref<InstanceType<typeof PaymentStatusConfirm> | null>(null);
  const changeStatus = (item: MonthInstallment) => statusConfirm.value?.ask(item.payment);

  // ===== Propozycje z e-maila =====
  const loanProposalsQuery = useLoanProposalsListQuery(LoanProposalStatus.EXTRACTED, canProposals);
  const proposalsCount = computed(() => loanProposalsQuery.data.value?.length ?? 0);
  const proposalsLabel = computed(() => {
    const n = proposalsCount.value;
    if (n === 1) return 'nową propozycję z e-maila';
    if (n >= 2 && n <= 4) return 'nowe propozycje z e-maila';
    return 'nowych propozycji z e-maila';
  });
</script>

<template>
  <PayInstallmentDialog ref="payDialog" />
  <PaymentStatusConfirm ref="statusConfirm" />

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
      <MonthSummaryTiles v-if="canPayments" :summary="summary" :loading="loadingPayments" />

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
          <MonthInstallmentList v-else :groups="groups" :can-pay="canPay" @pay="pay" @status="changeStatus" />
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
