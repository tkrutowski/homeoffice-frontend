<script setup lang="ts">
  import { computed } from 'vue';
  import { UtilsService } from '@/service/UtilsService';
  import { usePurchasesCurrentQuery } from '@/features/finance/purchases/queries/usePurchasesQueries';
  import { useCardsListQuery } from '@/features/finance/cards/queries/useCardsQueries';
  import { PaymentStatus } from '@/features/finance/payments/types';

  /**
   * Tablica: niespłacone zakupy na kartach jednej osoby - najbliższe terminy spłaty (termin + karta) i suma.
   * Ten sam klucz co „Bieżące zakupy” (`usePurchasesCurrentQuery`), więc przejście tam nie pobiera danych ponownie.
   */
  const props = defineProps<{ personId: number | null }>();

  const PREVIEW = 4;
  const purchasesQuery = usePurchasesCurrentQuery(() => props.personId);
  const cardsQuery = useCardsListQuery('ALL');

  interface CardDue {
    key: string;
    deadline: Date | null;
    cardName: string;
    count: number;
    amount: number;
  }

  /** Backend grupuje po terminie - dzielimy jeszcze po karcie, jak w „Bieżących zakupach”. */
  const dues = computed<CardDue[]>(() => {
    const result: CardDue[] = [];
    purchasesQuery.data.value?.forEach((purchases, deadlineKey) => {
      const byCard = new Map<number, CardDue>();
      for (const purchase of purchases) {
        if (purchase.paymentStatus === PaymentStatus.PAID) continue;
        let due = byCard.get(purchase.idCard);
        if (!due) {
          const card = cardsQuery.data.value?.find(c => c.id === purchase.idCard);
          due = {
            key: `${deadlineKey}|${purchase.idCard}`,
            deadline: purchase.paymentDeadline,
            cardName: card?.name ?? 'Karta',
            count: 0,
            amount: 0,
          };
          byCard.set(purchase.idCard, due);
        }
        due.count++;
        due.amount += Number(purchase.amount) || 0;
      }
      result.push(...byCard.values());
    });
    return result.sort((a, b) => (a.deadline?.getTime() ?? 0) - (b.deadline?.getTime() ?? 0));
  });

  const total = computed(() => dues.value.reduce((sum, due) => sum + due.amount, 0));
  const loading = computed(() => purchasesQuery.isPending.value && props.personId != null);

  const today = new Date();
  const isOverdue = (date: Date | null) => !!date && date.getTime() < new Date(today.toDateString()).getTime();
  const shortDate = (date: Date | null) =>
    date ? date.toLocaleDateString('pl-PL', { day: 'numeric', month: 'short' }) : 'bez terminu';
  const purchasesLabel = (n: number) => (n === 1 ? '1 zakup' : n < 5 ? `${n} zakupy` : `${n} zakupów`);
</script>

<template>
  <section
    class="flex flex-col gap-3 rounded-2xl border border-surface-200 bg-surface-0 p-4 dark:border-surface-700 dark:bg-surface-900"
    aria-labelledby="cards-to-pay-title"
  >
    <div class="flex items-baseline justify-between gap-3">
      <h2 id="cards-to-pay-title" class="m-0 text-base font-bold text-surface-900 dark:text-surface-0">
        Karty do spłaty
      </h2>
      <router-link :to="{ name: 'PurchasesCurrent' }" class="text-sm font-semibold text-primary hover:underline">
        Zakupy
      </router-link>
    </div>

    <div v-if="loading" class="flex flex-col gap-2">
      <Skeleton height="2rem" width="50%" />
      <Skeleton height="2.5rem" />
      <Skeleton height="2.5rem" />
    </div>
    <template v-else>
      <div class="flex items-baseline gap-2">
        <span class="text-2xl font-bold tabular-nums text-surface-900 dark:text-surface-0">
          {{ UtilsService.formatCurrency(total) }}
        </span>
        <span class="text-sm text-surface-600 dark:text-surface-400">razem</span>
      </div>
      <p v-if="dues.length === 0" class="m-0 text-sm text-surface-600 dark:text-surface-400">
        Brak niespłaconych zakupów na kartach.
      </p>
      <ul v-else class="m-0 flex list-none flex-col p-0">
        <li
          v-for="due in dues.slice(0, PREVIEW)"
          :key="due.key"
          class="flex min-h-12 items-center gap-3 border-t border-surface-200 text-sm first:border-t-0 dark:border-surface-700"
        >
          <span
            class="w-14 shrink-0 font-semibold"
            :class="isOverdue(due.deadline) ? 'text-red-600 dark:text-red-400' : 'text-surface-900 dark:text-surface-0'"
          >
            {{ shortDate(due.deadline) }}
          </span>
          <span class="flex min-w-0 flex-1 flex-col">
            <span class="truncate font-medium text-surface-900 dark:text-surface-0">{{ due.cardName }}</span>
            <span class="text-xs text-surface-600 dark:text-surface-400">{{ purchasesLabel(due.count) }}</span>
          </span>
          <span class="shrink-0 font-semibold tabular-nums text-surface-900 dark:text-surface-0">
            {{ UtilsService.formatCurrency(due.amount) }}
          </span>
        </li>
      </ul>
      <router-link
        v-if="dues.length > PREVIEW"
        :to="{ name: 'PurchasesCurrent' }"
        class="text-sm text-surface-600 hover:text-primary dark:text-surface-400"
      >
        i jeszcze {{ dues.length - PREVIEW }} - zobacz wszystkie
      </router-link>
    </template>
  </section>
</template>
