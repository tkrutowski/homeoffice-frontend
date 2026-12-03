<script setup lang="ts">
  import { computed, ref } from 'vue';
  import { useRoute } from 'vue-router';
  import { useIsFetching } from '@tanstack/vue-query';
  import { useAuthorizationStore } from '@/stores/authorization.ts';
  import { libraryKeys } from '@/features/library/_shared/queryKeys';
  import { LIBRARY_SECTION_LINKS, useLibrarySection } from '@/features/library/_shared/useLibrarySection';
  import LibraryAskDialog from '@/features/library/home/LibraryAskDialog.vue';
  import LibraryMobileTopBar from '@/features/library/_shared/LibraryMobileTopBar.vue';
  import LibraryBottomNav from '@/features/library/_shared/LibraryBottomNav.vue';
  import LibraryMoreSheet from '@/features/library/_shared/LibraryMoreSheet.vue';
  import LibraryAskMenuField from '@/features/library/_shared/LibraryAskMenuField.vue';
  import BookDetailsPanel from '@/features/library/catalog/BookDetailsPanel.vue';

  /**
   * Nawigacja Library. Telefon (< md): górny pasek modułu + dolna nawigacja + arkusz „Więcej” (meta `mobileModuleBar`).
   * Od md: pasek sekcji (same linki, aktywna podkreślona), pole „Zapytaj bibliotekę” (od xl; niżej ikona ✦),
   * „Nowa książka” i pasek ładowania pod spodem. Wylogowanie jest w menu konta w `TheHeader`.
   */
  const authorizationStore = useAuthorizationStore();
  // Formularz na telefonie ma własny nagłówek i przycisk zapisu (meta `mobileFormPage`).
  const route = useRoute();
  const mobileFormPage = computed(() => route.meta.mobileFormPage === true);
  const activeSection = useLibrarySection();

  // Telefon: ikona ✦ w górnym pasku poza tablicą (tam jest pasek „Zapytaj bibliotekę”).
  const showAskButton = computed(() => authorizationStore.hasAccessLibrary && activeSection.value !== 'dashboard');
  const showAskDialog = ref(false);
  // `open()` zamiast samego `showAskDialog = true` - na telefonie wysuwa klawiaturę od razu.
  const askDialog = ref<InstanceType<typeof LibraryAskDialog> | null>(null);
  const openAsk = () => askDialog.value?.open();
  const showMoreSheet = ref(false);

  const libraryFetchingCount = useIsFetching({ queryKey: libraryKeys.all });
  const allLoading = computed(() => libraryFetchingCount.value > 0);

  // Aktywna sekcja: kolor primary + podkreślenie u dołu (ramka 3px; nieaktywne mają przezroczystą, żeby tekst nie skakał).
  const linkClass = (active: boolean) =>
    active
      ? 'border-b-primary text-primary font-semibold'
      : 'border-b-transparent text-surface-700 font-medium hover:text-surface-900 dark:text-surface-300 dark:hover:text-surface-0';
</script>

<template>
  <template v-if="!mobileFormPage">
    <LibraryMobileTopBar class="md:hidden" :loading="allLoading" :show-ask="showAskButton" @ask="openAsk" />
    <LibraryBottomNav class="md:hidden" @more="showMoreSheet = true" />
  </template>
  <LibraryMoreSheet v-model:visible="showMoreSheet" @ask="openAsk" />

  <div
    class="relative hidden h-15 items-stretch gap-3 border-b border-surface-200 bg-surface-0 px-4 md:flex lg:px-8 dark:border-surface-700 dark:bg-surface-900"
  >
    <nav aria-label="Menu biblioteki" class="flex min-w-0 flex-1 items-stretch overflow-x-auto [scrollbar-width:none]">
      <router-link
        v-for="link in LIBRARY_SECTION_LINKS"
        :key="link.section"
        :to="link.to"
        :aria-current="activeSection === link.section ? 'page' : undefined"
        class="flex shrink-0 items-center whitespace-nowrap border-y-[3px] border-t-transparent px-3.5 text-[15px] transition-colors"
        :class="linkClass(activeSection === link.section)"
      >
        {{ link.label }}
      </router-link>
    </nav>

    <div v-if="authorizationStore.hasAccessLibrary" class="flex shrink-0 items-center gap-2">
      <LibraryAskMenuField
        class="hidden xl:flex"
        @submit="askDialog?.openWithText($event)"
        @voice="askDialog?.open('voice')"
        @image="askDialog?.openWithImage($event)"
      />
      <Button
        icon="pi pi-sparkles"
        outlined
        class="xl:hidden"
        aria-label="Zapytaj bibliotekę"
        title="Zapytaj bibliotekę"
        @click="openAsk"
      />
      <router-link v-slot="{ navigate }" :to="{ name: 'Book', params: { isEdit: 'false', bookId: 0 } }" custom>
        <Button icon="pi pi-plus" aria-label="Nowa książka" title="Nowa książka" class="lg:hidden" @click="navigate" />
        <Button label="Nowa książka" icon="pi pi-plus" class="hidden lg:inline-flex" @click="navigate" />
      </router-link>
    </div>

    <ProgressBar
      v-if="allLoading"
      mode="indeterminate"
      class="absolute inset-x-0 bottom-0"
      :pt="{ root: { class: 'h-0.5! rounded-none! bg-transparent!' } }"
      aria-label="Pobieranie danych"
    />
  </div>

  <LibraryAskDialog v-if="authorizationStore.hasAccessLibrary" ref="askDialog" v-model:visible="showAskDialog" />
  <!-- Karta książki (`?book=<id>`, `useBookDetails`) - jedna instancja na każdej stronie Library. -->
  <BookDetailsPanel v-if="authorizationStore.hasAccessLibrary" />
</template>
