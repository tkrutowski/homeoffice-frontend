<script setup lang="ts">
  import { computed } from 'vue';
  import moment from 'moment';
  import { UtilsService } from '@/service/UtilsService';
  import {
    useTransactionCategoriesQuery,
    useTransactionsBetweenQuery,
  } from '@/features/finance/transactions/queries/useTransactionsQueries';
  import {
    getTransactionCategoryType,
    parseTransactionAmount,
  } from '@/features/finance/transactions/useBankTransactionFilters';
  import { resolveTransactionCategory } from '@/features/finance/transactions/transactionEnrichment';

  /**
   * Tablica: transakcje bieżącego miesiąca jednej osoby - przychody, wydatki, bilans i największe kategorie wydatków.
   * Ten sam klucz co lista transakcji dla miesiąca (`useTransactionsBetweenQuery`). Pełna analiza - Dashboard transakcji.
   */
  const props = defineProps<{ personId: number | null }>();

  const TOP_CATEGORIES = 3;
  const now = moment();
  const monthLabel = now.toDate().toLocaleDateString('pl-PL', { month: 'long' });
  const dateFrom = now.clone().startOf('month').format('YYYY-MM-DD');
  const dateTo = now.clone().endOf('month').format('YYYY-MM-DD');

  const transactionsQuery = useTransactionsBetweenQuery(dateFrom, dateTo);
  const categoriesQuery = useTransactionCategoriesQuery();
  const categories = computed(() => categoriesQuery.data.value ?? []);

  const transactions = computed(() =>
    (transactionsQuery.data.value ?? []).filter(t => props.personId == null || t.idUser === props.personId)
  );

  const income = computed(() =>
    transactions.value
      .filter(t => getTransactionCategoryType(t, categories.value) === 'INCOME')
      .reduce((sum, t) => sum + parseTransactionAmount(t.amount), 0)
  );
  const expenses = computed(() =>
    transactions.value
      .filter(t => getTransactionCategoryType(t, categories.value) === 'EXPENSE')
      .reduce((sum, t) => sum + parseTransactionAmount(t.amount), 0)
  );
  const net = computed(() => income.value - expenses.value);

  const topCategories = computed(() => {
    const byCategory = new Map<string, { name: string; color: string; amount: number }>();
    for (const t of transactions.value) {
      if (getTransactionCategoryType(t, categories.value) !== 'EXPENSE') continue;
      const category = resolveTransactionCategory(t.transactionCategory, categories.value);
      const name = category?.name ?? 'Bez kategorii';
      const entry = byCategory.get(name) ?? { name, color: category?.color ?? '', amount: 0 };
      entry.amount += parseTransactionAmount(t.amount);
      byCategory.set(name, entry);
    }
    return [...byCategory.values()].sort((a, b) => b.amount - a.amount).slice(0, TOP_CATEGORIES);
  });
  const sharePercent = (amount: number) => (expenses.value > 0 ? Math.round((amount / expenses.value) * 100) : 0);

  const loading = computed(() => transactionsQuery.isPending.value);
</script>

<template>
  <section
    class="flex flex-col gap-3 rounded-2xl border border-surface-200 bg-surface-0 p-4 dark:border-surface-700 dark:bg-surface-900"
    aria-labelledby="month-transactions-title"
  >
    <div class="flex items-baseline justify-between gap-3">
      <h2 id="month-transactions-title" class="m-0 text-base font-bold text-surface-900 dark:text-surface-0">
        Transakcje · {{ monthLabel }}
      </h2>
      <router-link :to="{ name: 'TransactionsDashboard' }" class="text-sm font-semibold text-primary hover:underline">
        Dashboard
      </router-link>
    </div>

    <div v-if="loading" class="flex flex-col gap-2">
      <Skeleton height="3rem" />
      <Skeleton height="1.5rem" />
      <Skeleton height="1.5rem" />
    </div>
    <template v-else>
      <dl class="m-0 grid grid-cols-3 gap-2">
        <div class="flex flex-col gap-0.5">
          <dt class="text-xs text-surface-600 dark:text-surface-400">Przychody</dt>
          <dd class="m-0 text-[15px] font-bold tabular-nums text-green-700 dark:text-green-400">
            {{ UtilsService.formatCurrency(income) }}
          </dd>
        </div>
        <div class="flex flex-col gap-0.5">
          <dt class="text-xs text-surface-600 dark:text-surface-400">Wydatki</dt>
          <dd class="m-0 text-[15px] font-bold tabular-nums text-red-600 dark:text-red-400">
            {{ UtilsService.formatCurrency(expenses) }}
          </dd>
        </div>
        <div class="flex flex-col gap-0.5">
          <dt class="text-xs text-surface-600 dark:text-surface-400">Bilans</dt>
          <dd
            class="m-0 text-[15px] font-bold tabular-nums"
            :class="net >= 0 ? 'text-green-700 dark:text-green-400' : 'text-red-600 dark:text-red-400'"
          >
            {{ net >= 0 ? '+' : '' }}{{ UtilsService.formatCurrency(net) }}
          </dd>
        </div>
      </dl>

      <p v-if="transactions.length === 0" class="m-0 text-sm text-surface-600 dark:text-surface-400">
        Brak transakcji w tym miesiącu.
      </p>
      <ul
        v-else-if="topCategories.length"
        class="m-0 flex list-none flex-col gap-2 p-0"
        aria-label="Największe wydatki"
      >
        <li v-for="category in topCategories" :key="category.name" class="flex flex-col gap-1">
          <div class="flex items-baseline justify-between gap-2 text-sm">
            <span class="truncate text-surface-900 dark:text-surface-0">{{ category.name }}</span>
            <span class="shrink-0 tabular-nums text-surface-700 dark:text-surface-300">
              {{ UtilsService.formatCurrency(category.amount) }}
            </span>
          </div>
          <div class="h-1.5 overflow-hidden rounded-full bg-surface-200 dark:bg-surface-700" aria-hidden="true">
            <div
              class="h-full rounded-full bg-surface-500"
              :style="{
                width: `${sharePercent(category.amount)}%`,
                ...(category.color ? { backgroundColor: category.color } : {}),
              }"
            />
          </div>
        </li>
      </ul>
    </template>
  </section>
</template>
