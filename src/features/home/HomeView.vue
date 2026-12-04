<script setup lang="ts">
  import { computed } from 'vue';
  import MainPageShell from '@/components/layout/MainPageShell.vue';
  import { useAuthorizationStore } from '@/stores/authorization';
  import { useMyProfileQuery } from '@/features/account/profile/queries/useProfileQueries';
  import AttentionStrip from '@/features/home/AttentionStrip.vue';
  import FinanceHomeCard from '@/features/home/FinanceHomeCard.vue';
  import LibraryHomeCard from '@/features/home/LibraryHomeCard.vue';
  import DeviceHomeCard from '@/features/home/DeviceHomeCard.vue';

  /**
   * Strona główna HomeOffice: powitanie, „Wymaga uwagi” (jak dzwonek) i karty modułów z danymi z ich zapytań.
   * Nawigacja między modułami jest w `TheHeader` (od lg); na telefonie karty są wejściem do modułów.
   */
  const authStore = useAuthorizationStore();
  const profileQuery = useMyProfileQuery(computed(() => authStore.isAuthenticatedOrToken));

  const now = new Date();
  const greeting = now.getHours() >= 18 ? 'Dobry wieczór' : 'Dzień dobry';
  const dateLabel = now.toLocaleDateString('pl-PL', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  const firstName = computed(() => profileQuery.data.value?.firstName || authStore.username);
</script>

<template>
  <MainPageShell>
    <div class="mx-auto flex w-full max-w-[1280px] flex-col gap-4 px-4 py-5 md:gap-6 md:px-10 md:py-9">
      <div class="flex flex-col gap-0.5 md:flex-row md:items-baseline md:gap-4">
        <h1 class="m-0 text-2xl font-bold text-surface-900 dark:text-surface-0 md:text-[30px]">
          {{ greeting }}<template v-if="firstName">, {{ firstName }}</template>
        </h1>
        <span class="text-sm text-surface-600 dark:text-surface-400 md:text-[15px]">{{ dateLabel }}</span>
      </div>

      <AttentionStrip />

      <div class="grid grid-cols-1 items-start gap-4 lg:grid-cols-3 lg:gap-6">
        <FinanceHomeCard />
        <LibraryHomeCard />
        <DeviceHomeCard />
      </div>
    </div>
  </MainPageShell>
</template>
