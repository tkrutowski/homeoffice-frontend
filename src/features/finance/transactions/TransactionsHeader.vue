<script setup lang="ts">
  /**
   * Nagłówek sekcji Transakcje: tytuł (od md), zakładki „Lista” / „Analiza” (linki do tras `Transactions` /
   * `TransactionsDashboard` - jak zakładki Zakupów) i slot na przełącznik okresu i akcje.
   */
  defineProps<{ active: 'list' | 'analysis' }>();

  const tabs = [
    { key: 'list', label: 'Lista', to: { name: 'Transactions' } },
    { key: 'analysis', label: 'Analiza', to: { name: 'TransactionsDashboard' } },
  ] as const;

  const tabClass = (active: boolean) =>
    active
      ? 'bg-surface-0 font-semibold text-surface-900 shadow-sm dark:bg-surface-700 dark:text-surface-0'
      : 'font-medium text-surface-600 hover:text-surface-900 dark:text-surface-400 dark:hover:text-surface-0';
</script>

<template>
  <div class="flex flex-wrap items-center gap-3">
    <h1 class="m-0 hidden text-2xl font-bold tracking-tight text-surface-900 md:block dark:text-surface-0">
      Transakcje
    </h1>
    <nav
      aria-label="Transakcje"
      class="grid w-full grid-cols-2 rounded-xl bg-surface-200 p-0.5 md:flex md:w-auto dark:bg-surface-800"
    >
      <router-link
        v-for="tab in tabs"
        :key="tab.key"
        :to="tab.to"
        :aria-current="active === tab.key ? 'page' : undefined"
        class="rounded-lg px-4 py-2 text-center text-sm transition-colors md:py-1.5"
        :class="tabClass(active === tab.key)"
      >
        {{ tab.label }}
      </router-link>
    </nav>
    <span class="hidden flex-1 md:block" />
    <slot />
  </div>
</template>
