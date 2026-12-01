<script setup lang="ts">
  import BookTextSearchPanel from '@/features/library/catalog/BookTextSearchPanel.vue';
  import { useBookTextSearch } from '@/features/library/catalog/useBookTextSearch';
  import { useBookSearchNavigation } from '@/features/library/catalog/useBookSearchNavigation';
  import { useLibraryAskExamples } from '@/features/library/home/useLibraryAskExamples';
  import type { Series } from '@/features/library/series/types';
  import type { UserBook } from '@/features/library/shelf/types';

  /**
   * „Zapytaj bibliotekę” na stronie głównej Library: dowolne pytanie (książka albo cykl),
   * przykłady z tego, co użytkownik właśnie czyta i gdzie są nowości. Nic nie wysyła się samo.
   */
  const props = defineProps<{
    /** Książki czytane teraz - ich cykle dają przykłady „następny tom”. */
    readingNow: UserBook[];
    /** Cykle z nowymi tomami - przykłady „nieprzeczytane”. */
    seriesWithNewBooks: Series[];
  }>();

  const { text, response, loading, image, shelfHints, search, searchImage } = useBookTextSearch();
  const navigation = useBookSearchNavigation();

  const examples = useLibraryAskExamples(
    () => props.readingNow,
    () => props.seriesWithNewBooks
  );
</script>

<template>
  <Panel>
    <template #header>
      <div class="flex items-center gap-2">
        <i class="pi pi-sparkles text-primary" aria-hidden="true" />
        <span class="text-xl font-bold text-surface-900 dark:text-surface-0">Zapytaj bibliotekę</span>
        <span class="hidden text-sm text-surface-600 dark:text-surface-400 sm:inline">
          - książka po tytule i autorze albo tomy cyklu, wpisz lub podyktuj
        </span>
      </div>
    </template>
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
      @import-url="navigation.importBook($event, shelfHints)"
      @open-book="navigation.openBook"
    />
  </Panel>
</template>
