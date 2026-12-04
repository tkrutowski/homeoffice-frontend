<script setup lang="ts">
  import { computed } from 'vue';
  import moment from 'moment';
  import { useAuthorizationStore } from '@/stores/authorization';
  import { useMyProfileQuery } from '@/features/account/profile/queries/useProfileQueries';
  import { usePaymentsByStatusYearQuery } from '@/features/finance/payments/queries/usePaymentsQueries';
  import { usePurchasesSumToPayQuery } from '@/features/finance/purchases/queries/usePurchasesQueries';
  import { PaymentStatus } from '@/features/finance/payments/types';
  import { UtilsService } from '@/service/UtilsService';
  import { summarizeMonthPayments } from '@/features/home/financeMonthSummary';
  import ModuleCard from '@/features/home/ModuleCard.vue';
  import ModuleCardAction from '@/features/home/ModuleCardAction.vue';

  /** Karta Finansów: płatności bieżącego miesiąca zalogowanego użytkownika + zakupy na kartach do spłaty. */
  const authStore = useAuthorizationStore();
  const canPayments = computed(() => authStore.hasAccessFinancePayment);
  const canPurchases = computed(() => authStore.hasAccessFinancePurchase);

  const today = new Date();
  const monthLabel = today.toLocaleDateString('pl-PL', { month: 'long', year: 'numeric' });

  // Ten sam klucz co plakietka konta (`useUserBadge`) - bez dodatkowego zapytania.
  const profileQuery = useMyProfileQuery(computed(() => authStore.isAuthenticatedOrToken));
  const paymentsQuery = usePaymentsByStatusYearQuery(
    { status: PaymentStatus.ALL, year: today.getFullYear() },
    canPayments
  );
  const sumToPayQuery = usePurchasesSumToPayQuery(canPurchases);

  // Odpowiedź to mapa id użytkownika → jego płatności; karta pokazuje tylko zalogowanego.
  const myPayments = computed(() => {
    const id = profileQuery.data.value?.id;
    return id == null ? [] : (paymentsQuery.data.value?.get(String(id)) ?? []);
  });
  const summary = computed(() => summarizeMonthPayments(myPayments.value, today));
  const paidPercent = computed(() =>
    summary.value.total > 0 ? Math.round((summary.value.paid / summary.value.total) * 100) : 0
  );
  const loading = computed(() => paymentsQuery.isPending.value || profileQuery.isPending.value);
</script>

<template>
  <ModuleCard
    icon="pi-wallet"
    title="Finanse"
    :subtitle="`Płatności · ${monthLabel}`"
    :to="{ name: 'FinanceHome' }"
    :locked="!authStore.hasAccessFinance"
  >
    <template v-if="canPayments">
      <div v-if="loading" class="flex flex-col gap-2.5">
        <Skeleton height="2rem" width="60%" />
        <Skeleton height="0.5rem" />
        <Skeleton height="2.75rem" />
        <Skeleton height="2.75rem" />
      </div>
      <template v-else>
        <div class="flex flex-col gap-2">
          <div class="flex items-baseline justify-between gap-3">
            <span class="text-2xl font-bold text-surface-900 dark:text-surface-0 md:text-[28px]">
              {{ UtilsService.formatCurrency(summary.toPay) }}
            </span>
            <span class="text-sm text-surface-600 dark:text-surface-400">do zapłaty</span>
          </div>
          <div
            class="flex h-2 overflow-hidden rounded-full bg-surface-200 dark:bg-surface-700"
            role="progressbar"
            aria-label="Opłacone w tym miesiącu"
            :aria-valuenow="paidPercent"
            aria-valuemin="0"
            aria-valuemax="100"
          >
            <span class="bg-green-600 dark:bg-green-500" :style="{ width: `${paidPercent}%` }" />
          </div>
          <span class="text-sm text-surface-700 dark:text-surface-300">
            {{ summary.total > 0 ? `${summary.paid} z ${summary.total} opłacone` : 'Brak płatności w tym miesiącu' }}
          </span>
        </div>

        <ul
          v-if="summary.upcoming.length"
          class="m-0 flex list-none flex-col border-t border-surface-200 p-0 dark:border-surface-700"
          aria-label="Najbliższe płatności"
        >
          <li
            v-for="(item, index) in summary.upcoming"
            :key="item.key"
            class="flex min-h-11 items-center gap-2.5 border-b border-surface-200 text-sm last:border-b-0 dark:border-surface-700"
            :class="{ 'hidden md:flex': index === 2 }"
          >
            <span
              class="w-12 shrink-0 font-semibold"
              :class="item.overdue ? 'text-red-600 dark:text-red-400' : 'text-surface-900 dark:text-surface-0'"
            >
              {{ moment(item.deadline).format('DD.MM') }}
            </span>
            <span class="min-w-0 flex-1 truncate text-surface-900 dark:text-surface-0">{{ item.name }}</span>
            <span v-if="item.overdue" class="shrink-0 text-red-600 dark:text-red-400">po terminie</span>
            <span v-else class="shrink-0 text-surface-700 dark:text-surface-300">
              {{ UtilsService.formatCurrency(item.amount) }}
            </span>
          </li>
        </ul>
      </template>
    </template>

    <span
      v-if="canPurchases && sumToPayQuery.data.value != null"
      class="text-sm text-surface-600 dark:text-surface-400"
    >
      Karty do spłaty:
      <b class="font-semibold text-surface-900 dark:text-surface-0">
        {{ UtilsService.formatCurrency(sumToPayQuery.data.value) }}
      </b>
    </span>

    <template #actions>
      <ModuleCardAction
        v-if="canPurchases"
        primary
        icon="pi-plus"
        label="Zakup"
        :to="{ name: 'Purchase', params: { isEdit: 'false', purchaseId: 0 } }"
      />
      <ModuleCardAction v-if="canPayments" label="Płatności" :to="{ name: 'Payments' }" />
    </template>
  </ModuleCard>
</template>
