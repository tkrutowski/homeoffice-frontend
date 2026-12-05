<script setup lang="ts">
  import type { RouteLocationRaw } from 'vue-router';
  import { UtilsService } from '@/service/UtilsService';
  import { useBanksListQuery } from '@/features/finance/banks/queries/useBanksQueries';
  import { useFirmsStore } from '@/stores/firms';
  import type { MonthInstallment, MonthInstallmentGroup } from '@/features/finance/payments/monthPayments';

  /**
   * Raty miesiąca w grupach „Po terminie” / „Do zapłaty” / „Opłacone” (w grupie rosnąco wg dnia płatności).
   * Nazwa prowadzi do strony płatności; „Zapłać” emituje `pay` (okno `PayInstallmentDialog` trzyma rodzic).
   * Od md wiersz tabeli, niżej karta.
   */
  defineProps<{
    groups: MonthInstallmentGroup[];
    /** Czy pokazywać „Zapłać” (uprawnienia do zapisu kredytów / opłat). */
    canPay: (item: MonthInstallment) => boolean;
  }>();
  const emit = defineEmits<{ (e: 'pay', item: MonthInstallment): void }>();

  const banksQuery = useBanksListQuery();
  const firmsStore = useFirmsStore();

  /** `idIssuer` = id banku (LOAN) albo firmy (FEE) - szukamy po typie, bo id mogą się powtarzać. */
  function issuerName(item: MonthInstallment): string {
    const { idIssuer, paymentType } = item.payment;
    if (idIssuer == null) return '';
    if (paymentType === 'LOAN') return banksQuery.data.value?.find(bank => bank.id === idIssuer)?.name ?? '';
    return firmsStore.getFirm(idIssuer)?.name ?? '';
  }

  function meta(item: MonthInstallment): string {
    const type = item.payment.paymentType === 'LOAN' ? 'Kredyt' : 'Opłata';
    const number = 'installmentNumber' in item.installment ? `rata ${item.installment.installmentNumber}` : '';
    return [issuerName(item), type, number].filter(Boolean).join(' · ');
  }

  const shortDate = (date: Date) => date.toLocaleDateString('pl-PL', { day: 'numeric', month: 'short' });
  const days = (n: number) => `${n} ${n === 1 ? 'dzień' : 'dni'}`;

  function hint(item: MonthInstallment): string {
    if (item.state === 'paid') return item.paymentDate ? `zapłacono ${shortDate(item.paymentDate)}` : 'zapłacono';
    if (item.state === 'overdue') return `${days(-item.daysToDeadline)} po terminie`;
    if (item.daysToDeadline === 0) return 'dziś';
    if (item.daysToDeadline === 1) return 'jutro';
    return `za ${days(item.daysToDeadline)}`;
  }

  function hintClass(item: MonthInstallment): string {
    if (item.state === 'overdue') return 'font-semibold text-red-600 dark:text-red-400';
    if (item.state === 'paid') return 'text-green-700 dark:text-green-400';
    if (item.daysToDeadline <= 3) return 'font-semibold text-primary';
    return 'text-surface-600 dark:text-surface-400';
  }

  const detailsRoute = (item: MonthInstallment): RouteLocationRaw => ({
    name: item.payment.paymentType === 'LOAN' ? 'PaymentLoan' : 'PaymentFee',
    params: { id: item.payment.id },
  });

  const groupTitleClass: Record<MonthInstallmentGroup['state'], string> = {
    overdue: 'text-red-600 dark:text-red-400',
    pending: 'text-surface-900 dark:text-surface-0',
    paid: 'text-green-700 dark:text-green-400',
  };
</script>

<template>
  <div class="flex flex-col gap-5">
    <section v-for="group in groups" :key="group.state" class="flex flex-col gap-2">
      <h3 class="m-0 text-sm font-bold" :class="groupTitleClass[group.state]">
        {{ group.label }}
        <span class="font-medium text-surface-600 dark:text-surface-400">· {{ group.items.length }}</span>
      </h3>
      <ul
        class="m-0 flex list-none flex-col gap-2 p-0 md:gap-0 md:overflow-hidden md:rounded-xl md:border md:border-surface-200 md:bg-surface-0 md:dark:border-surface-700 md:dark:bg-surface-900"
      >
        <li
          v-for="item in group.items"
          :key="item.key"
          class="flex flex-col gap-2 rounded-xl border p-3.5 md:grid md:grid-cols-[minmax(0,1fr)_9rem_8rem_6.5rem] md:items-center md:gap-3 md:rounded-none md:border-0 md:border-t md:border-surface-200 md:px-4 md:py-3 md:first:border-t-0 md:dark:border-surface-700"
          :class="
            item.state === 'overdue'
              ? 'border-red-200 bg-red-50 dark:border-red-900 dark:bg-red-950/40'
              : 'border-surface-200 bg-surface-0 dark:border-surface-700 dark:bg-surface-900 md:bg-transparent md:dark:bg-transparent'
          "
        >
          <div class="flex min-w-0 items-start justify-between gap-3">
            <div class="flex min-w-0 flex-col gap-0.5">
              <router-link
                :to="detailsRoute(item)"
                class="truncate text-[15px] font-semibold text-surface-900 hover:text-primary dark:text-surface-0"
              >
                {{ item.payment.name }}
              </router-link>
              <span class="truncate text-xs text-surface-600 dark:text-surface-400">{{ meta(item) }}</span>
            </div>
            <span class="shrink-0 text-[15px] font-bold tabular-nums text-surface-900 md:hidden dark:text-surface-0">
              {{ UtilsService.formatCurrency(item.amount) }}
            </span>
          </div>

          <div class="flex items-center gap-2 md:flex-col md:items-start md:gap-0.5">
            <span class="text-sm font-medium text-surface-900 dark:text-surface-0">
              {{ shortDate(item.deadline) }}
            </span>
            <span class="text-xs" :class="hintClass(item)">{{ hint(item) }}</span>
            <span class="flex-1 md:hidden" />
            <Button
              v-if="item.state !== 'paid' && canPay(item)"
              label="Zapłać"
              size="small"
              class="md:hidden"
              @click="emit('pay', item)"
            />
          </div>

          <span
            class="hidden text-right text-[15px] font-bold tabular-nums text-surface-900 md:block dark:text-surface-0"
          >
            {{ UtilsService.formatCurrency(item.amount) }}
          </span>

          <div class="hidden justify-end md:flex">
            <Button
              v-if="item.state !== 'paid' && canPay(item)"
              label="Zapłać"
              size="small"
              :outlined="item.state === 'pending'"
              @click="emit('pay', item)"
            />
          </div>
        </li>
      </ul>
    </section>
  </div>
</template>
