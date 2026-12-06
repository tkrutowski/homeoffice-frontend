<script setup lang="ts">
  import { computed, ref } from 'vue';
  import { UtilsService } from '@/service/UtilsService';
  import GenericChartPanel from '@/components/GenericChartPanel.vue';
  import type { GenericChartData } from '@/components/chartTypes';
  import { FinanceChartService } from '@/features/finance/_shared/FinanceChartService';
  import { useLoansByYearStatusUserQuery } from '@/features/finance/loans/queries/useLoansQueries';
  import { useFeesByYearStatusUserQuery } from '@/features/finance/fees/queries/useFeesQueries';
  import { usePurchasesByYearAndUserQuery } from '@/features/finance/purchases/queries/usePurchasesQueries';
  import { useCardsListQuery } from '@/features/finance/cards/queries/useCardsQueries';
  import { PaymentStatus } from '@/features/finance/payments/types';
  import type { Purchase } from '@/features/finance/purchases/types';

  /**
   * Tablica: rok jednej osoby - sumy do spłaty (kredyty, opłaty, zakupy na kartach) i wszystkie wykresy roczne.
   * Wykresy liczone `computed` z zapytań (klucze jak dotąd: `loans/fees.byYearStatusUser`, `purchases.byYearUser`).
   */
  const props = defineProps<{
    personId: number | null;
    canLoans: boolean;
    canFees: boolean;
    canPurchases: boolean;
  }>();

  const MONTHS = [
    'Styczeń',
    'Luty',
    'Marzec',
    'Kwiecień',
    'Maj',
    'Czerwiec',
    'Lipiec',
    'Sierpień',
    'Wrzesień',
    'Październik',
    'Listopad',
    'Grudzień',
  ];
  const EMPTY: GenericChartData = { labels: [], datasets: [], categoryTotals: [] };

  const currentYear = new Date().getFullYear();
  const year = ref(currentYear);
  const userId = computed(() => props.personId ?? undefined);
  const hasPerson = computed(() => props.personId != null);

  const loansQuery = useLoansByYearStatusUserQuery(year, 'TO_PAY', userId, () => hasPerson.value && props.canLoans);
  const feesQuery = useFeesByYearStatusUserQuery(year, 'TO_PAY', userId, () => hasPerson.value && props.canFees);
  const purchasesQuery = usePurchasesByYearAndUserQuery(year, userId, () => hasPerson.value && props.canPurchases);
  const cardsQuery = useCardsListQuery('ALL');

  const loans = computed(() => loansQuery.data.value ?? []);
  const fees = computed(() => feesQuery.data.value ?? []);
  const purchases = computed(() => purchasesQuery.data.value ?? new Map<string, Purchase[]>());
  const cards = computed(() => cardsQuery.data.value ?? []);
  const cardsActive = computed(() => cards.value.filter(card => card.activeStatus === 'ACTIVE'));
  const getCard = (cardId: number) => cards.value.find(card => card.id === cardId);

  const installmentsToPay = (
    list: { installmentList: { paymentStatus: PaymentStatus; installmentAmountToPay: number }[] }[]
  ) =>
    list.reduce(
      (sum, item) =>
        sum +
        item.installmentList
          .filter(i => i.paymentStatus === PaymentStatus.TO_PAY)
          .reduce((s, i) => s + (Number(i.installmentAmountToPay) || 0), 0),
      0
    );

  const loansToPay = computed(() => installmentsToPay(loans.value));
  const feesToPay = computed(() => installmentsToPay(fees.value));
  const purchasesToPay = computed(() => {
    let total = 0;
    purchases.value.forEach(list =>
      list.forEach(p => {
        if (p.paymentStatus === PaymentStatus.TO_PAY) total += Number(p.amount) || 0;
      })
    );
    return total;
  });
  const totals = computed(() =>
    [
      { label: 'Kredyty', value: loansToPay.value, show: props.canLoans },
      { label: 'Opłaty', value: feesToPay.value, show: props.canFees },
      { label: 'Zakupy na kartach', value: purchasesToPay.value, show: props.canPurchases },
    ].filter(t => t.show)
  );
  const totalToPay = computed(() => totals.value.reduce((sum, t) => sum + t.value, 0));

  const chart = (build: (id: number) => GenericChartData) =>
    computed(() => (props.personId == null ? EMPTY : build(props.personId)));
  const loansSummaryChart = chart(id => FinanceChartService.createLoansSummaryChartData(loans.value, id));
  const purchasesSummaryChart = chart(id =>
    FinanceChartService.createPurchasesSummaryChartData(
      cardsActive.value,
      new Map([[id, purchases.value]]),
      id,
      getCard
    )
  );
  const loansChart = chart(id => FinanceChartService.createLoansChartData(loans.value, id, year.value, MONTHS));
  const feesChart = chart(id => FinanceChartService.createFeesChartData(fees.value, id, year.value, MONTHS));
  const purchasesChart = chart(id =>
    FinanceChartService.createPurchaseChartData(id, purchases.value, year.value, MONTHS, getCard)
  );

  const loadingLoans = computed(() => loansQuery.isFetching.value);
  const loadingFees = computed(() => feesQuery.isFetching.value);
  const loadingPurchases = computed(() => purchasesQuery.isFetching.value || cardsQuery.isPending.value);
</script>

<template>
  <section class="flex flex-col gap-4" aria-labelledby="finance-year-title">
    <div class="flex flex-wrap items-center gap-3">
      <h2 id="finance-year-title" class="m-0 text-lg font-bold text-surface-900 dark:text-surface-0">Rok {{ year }}</h2>
      <div
        class="flex items-center rounded-xl border border-surface-200 bg-surface-0 p-0.5 dark:border-surface-700 dark:bg-surface-900"
      >
        <Button icon="pi pi-chevron-left" text rounded aria-label="Poprzedni rok" @click="year--" />
        <span class="min-w-14 text-center text-sm font-semibold tabular-nums text-surface-900 dark:text-surface-0">{{
          year
        }}</span>
        <Button icon="pi pi-chevron-right" text rounded aria-label="Następny rok" @click="year++" />
      </div>
      <Button v-if="year !== currentYear" label="Bieżący rok" text size="small" @click="year = currentYear" />
    </div>

    <dl class="m-0 grid grid-cols-2 gap-3 lg:grid-cols-4">
      <div
        v-for="total in totals"
        :key="total.label"
        class="flex flex-col gap-1 rounded-xl border border-surface-200 bg-surface-0 px-4 py-3 dark:border-surface-700 dark:bg-surface-900"
      >
        <dt class="text-xs text-surface-600 dark:text-surface-400">{{ total.label }} do spłaty</dt>
        <dd class="m-0 text-lg font-bold tabular-nums text-surface-900 dark:text-surface-0">
          {{ UtilsService.formatCurrency(total.value) }}
        </dd>
      </div>
      <div
        class="flex flex-col gap-1 rounded-xl border border-primary/30 bg-primary/5 px-4 py-3 dark:border-primary/40 dark:bg-primary/10"
      >
        <dt class="text-xs font-medium text-surface-700 dark:text-surface-300">Razem do spłaty w {{ year }}</dt>
        <dd class="m-0 text-lg font-bold tabular-nums text-surface-900 dark:text-surface-0">
          {{ UtilsService.formatCurrency(totalToPay) }}
        </dd>
      </div>
    </dl>

    <div class="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <GenericChartPanel
        v-if="canLoans"
        :chart-data="loansSummaryChart"
        title="Kredyty do spłaty"
        icon="pi pi-building-columns"
        chart-type="bar"
        :loading="loadingLoans"
      />
      <GenericChartPanel
        v-if="canPurchases"
        :chart-data="purchasesSummaryChart"
        title="Zakupy do spłaty"
        icon="pi pi-shopping-cart"
        chart-type="bar"
        :loading="loadingPurchases"
      />
      <GenericChartPanel
        v-if="canLoans"
        :chart-data="loansChart"
        :title="`Płatności kredytów w ${year}`"
        icon="pi pi-chart-bar"
        chart-type="bar"
        :loading="loadingLoans"
        show-totals
      />
      <GenericChartPanel
        v-if="canFees"
        :chart-data="feesChart"
        :title="`Płatności opłat w ${year}`"
        icon="pi pi-chart-bar"
        chart-type="bar"
        :loading="loadingFees"
        show-totals
      />
    </div>
    <GenericChartPanel
      v-if="canPurchases"
      :chart-data="purchasesChart"
      :title="`Niespłacone zakupy w ${year}`"
      icon="pi pi-chart-line"
      chart-type="line"
      :loading="loadingPurchases"
      show-totals
      panel-class="h-full min-h-96"
    />
  </section>
</template>
