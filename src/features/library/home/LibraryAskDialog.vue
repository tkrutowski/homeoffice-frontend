<script setup lang="ts">
  import { computed } from 'vue';
  import BookTextSearchPanel from '@/features/library/catalog/BookTextSearchPanel.vue';
  import { useBookTextSearch } from '@/features/library/catalog/useBookTextSearch';
  import { useBookSearchNavigation } from '@/features/library/catalog/useBookSearchNavigation';
  import { useLibraryAskExamples } from '@/features/library/home/useLibraryAskExamples';
  import { seriesWithNewBooks, useSeriesListQuery } from '@/features/library/series/queries/useSeriesQueries';
  import { useUserbooksByStatusAndYearQuery } from '@/features/library/shelf/queries/useUserbooksQueries';
  import { ReadingStatus } from '@/features/library/shelf/types';

  /**
   * „Zapytaj bibliotekę” z menu Library - to samo co panel na stronie głównej, dostępne z każdego widoku.
   * Dane do przykładów (czytane teraz, cykle z nowościami) pobierane dopiero po pierwszym otwarciu.
   * Odpowiedź zostaje do opuszczenia strony - można zamknąć okno i wrócić do wyników.
   */
  const visible = defineModel<boolean>('visible', { default: false });

  const { text, response, loading, image, shelfHints, search, searchImage } = useBookTextSearch();
  const navigation = useBookSearchNavigation();

  // Bez tego każdy widok z menu Library pobierałby półkę i cykle tylko na zapas.
  const contextEnabled = computed(() => visible.value || response.value !== null);
  const { data: seriesListData } = useSeriesListQuery(contextEnabled);
  const { data: readingNowData } = useUserbooksByStatusAndYearQuery(
    ReadingStatus.READ_NOW,
    new Date().getFullYear(),
    contextEnabled
  );
  const examples = useLibraryAskExamples(
    () => readingNowData.value ?? [],
    () => seriesWithNewBooks(seriesListData.value)
  );

  function importBook(url: string) {
    visible.value = false;
    navigation.importBook(url, shelfHints.value);
  }

  function openBook(bookId: number) {
    visible.value = false;
    navigation.openBook(bookId);
  }
</script>

<template>
  <Dialog v-model:visible="visible" header="Zapytaj bibliotekę" modal dismissable-mask class="w-[95vw] max-w-3xl">
    <p class="mb-3 text-sm text-surface-600 dark:text-surface-400">
      Książka po tytule i autorze albo tomy cyklu - wpisz lub podyktuj.
    </p>
    <BookTextSearchPanel
      v-model:text="text"
      compact
      :response="response"
      :loading="loading"
      :import-loading="false"
      :importing-url="null"
      :examples="examples"
      confirm-label="Dodaj wybraną książkę do biblioteki"
      :image="image"
      @search="search"
      @search-image="searchImage"
      @import-url="importBook"
      @open-book="openBook"
    />
  </Dialog>
</template>
