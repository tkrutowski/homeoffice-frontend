<script setup lang="ts">
  import { computed, ref } from 'vue';
  import { useRoute, useRouter } from 'vue-router';
  import { useIsFetching } from '@tanstack/vue-query';
  import type { MenuItem } from 'primevue/menuitem';
  import Menu from 'primevue/menu';
  import { useAuthorizationStore } from '@/stores/authorization';
  import { financeKeys } from '@/features/finance/_shared/queryKeys';
  import { useFinanceSection, useFinanceSectionLinks } from '@/features/finance/_shared/useFinanceSection';
  import { FINANCE_NEW_ITEMS } from '@/features/finance/_shared/financeNewItems';
  import FinanceMobileTopBar from '@/features/finance/_shared/FinanceMobileTopBar.vue';
  import FinanceBottomNav from '@/features/finance/_shared/FinanceBottomNav.vue';
  import FinanceMoreSheet from '@/features/finance/_shared/FinanceMoreSheet.vue';
  import { useLoanProposalsListQuery } from '@/features/finance/loanProposals/queries/useLoanProposalsQueries';
  import { LoanProposalStatus } from '@/features/finance/loanProposals/types';

  /**
   * Nawigacja Finansów. Telefon (< md): górny pasek modułu + dolna nawigacja + arkusz „Więcej” (meta `mobileModuleBar`).
   * Od md: pasek sekcji (same linki, aktywna podkreślona), propozycje z e-maila, „Dodaj” i pasek ładowania pod spodem.
   * Wylogowanie jest w menu konta w `TheHeader`.
   */
  const authorizationStore = useAuthorizationStore();
  const route = useRoute();
  const router = useRouter();
  // Formularz na telefonie ma własny nagłówek (meta `mobileFormPage`) - bez paska modułu i dolnej nawigacji.
  const mobileFormPage = computed(() => route.meta.mobileFormPage === true);
  const activeSection = useFinanceSection();
  const sectionLinks = useFinanceSectionLinks();
  const showMoreSheet = ref(false);

  const financeFetchingCount = useIsFetching({ queryKey: financeKeys.all });
  const allLoading = computed(() => financeFetchingCount.value > 0);

  // Propozycje z e-maila (kredyt i/lub zakup) czekające na przejrzenie - ten sam klucz co dzwonek (bez dodatkowych zapytań).
  const canProposals = computed(
    () => authorizationStore.hasAccessFinanceLoan || authorizationStore.hasAccessFinancePurchase
  );
  const loanProposalsQuery = useLoanProposalsListQuery(LoanProposalStatus.EXTRACTED, canProposals);
  const proposalsCount = computed(() => loanProposalsQuery.data.value?.length ?? 0);

  const newMenu = ref<InstanceType<typeof Menu> | null>(null);
  const newMenuItems = computed<MenuItem[]>(() =>
    FINANCE_NEW_ITEMS.filter(item => item.can(authorizationStore)).map(item => ({
      label: item.label,
      icon: `pi ${item.icon}`,
      command: () => void router.push(item.to),
    }))
  );

  // Aktywna sekcja: kolor primary + podkreślenie u dołu (ramka 3px; nieaktywne mają przezroczystą, żeby tekst nie skakał).
  const linkClass = (active: boolean) =>
    active
      ? 'border-b-primary text-primary font-semibold'
      : 'border-b-transparent text-surface-700 font-medium hover:text-surface-900 dark:text-surface-300 dark:hover:text-surface-0';
</script>

<template>
  <template v-if="!mobileFormPage">
    <FinanceMobileTopBar class="md:hidden" :loading="allLoading" />
    <FinanceBottomNav class="md:hidden" @more="showMoreSheet = true" />
  </template>
  <FinanceMoreSheet v-model:visible="showMoreSheet" :proposals-count="proposalsCount" />

  <div
    class="relative hidden h-15 items-stretch gap-3 border-b border-surface-200 bg-surface-0 px-4 md:flex lg:px-8 dark:border-surface-700 dark:bg-surface-900"
  >
    <nav aria-label="Menu finansów" class="flex min-w-0 flex-1 items-stretch overflow-x-auto [scrollbar-width:none]">
      <router-link
        v-for="link in sectionLinks"
        :key="link.section"
        :to="link.to"
        :aria-current="activeSection === link.section ? 'page' : undefined"
        class="flex shrink-0 items-center whitespace-nowrap border-y-[3px] border-t-transparent px-3.5 text-[15px] transition-colors"
        :class="linkClass(activeSection === link.section)"
      >
        {{ link.label }}
      </router-link>
    </nav>

    <div class="flex shrink-0 items-center gap-2">
      <router-link v-if="canProposals" v-slot="{ navigate }" :to="{ name: 'LoanProposals' }" custom>
        <Button
          icon="pi pi-envelope"
          text
          :severity="activeSection === 'proposals' ? undefined : 'secondary'"
          :badge="proposalsCount > 0 ? String(proposalsCount) : undefined"
          aria-label="Propozycje z e-maila"
          title="Propozycje z e-maila"
          @click="navigate"
        />
      </router-link>
      <template v-if="newMenuItems.length > 0">
        <Button
          icon="pi pi-plus"
          aria-label="Dodaj"
          title="Dodaj"
          aria-haspopup="true"
          class="lg:hidden"
          @click="newMenu?.toggle($event)"
        />
        <Button
          label="Dodaj"
          icon="pi pi-plus"
          aria-haspopup="true"
          class="hidden lg:inline-flex"
          @click="newMenu?.toggle($event)"
        />
        <Menu ref="newMenu" :model="newMenuItems" popup />
      </template>
    </div>

    <ProgressBar
      v-if="allLoading"
      mode="indeterminate"
      class="absolute inset-x-0 bottom-0"
      :pt="{ root: { class: 'h-0.5! rounded-none! bg-transparent!' } }"
      aria-label="Pobieranie danych"
    />
  </div>
</template>
