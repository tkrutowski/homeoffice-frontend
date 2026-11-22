<script setup lang="ts">
  import { computed } from 'vue';
  import BookTextSearchPanel from '@/features/library/catalog/BookTextSearchPanel.vue';
  import { useBookTextSearch } from '@/features/library/catalog/useBookTextSearch';
  import { useBookSearchNavigation } from '@/features/library/catalog/useBookSearchNavigation';
  import { buildHomeExamples } from '@/features/library/catalog/bookSearchMessages';
  import { hasSupportedSeriesSource } from '@/features/library/series/seriesSource';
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

  const { text, response, loading, shelfHints, search } = useBookTextSearch();
  const navigation = useBookSearchNavigation();

  // Tylko cykle z adresem lubimyczytac.pl - inne i tak skończą się NO_SUPPORTED_SOURCE.
  const examples = computed(() => {
    const readingSeries = props.readingNow
      .map(userbook => userbook.book?.series)
      .filter((series): series is Series => !!series && hasSupportedSeriesSource(series))
      .map(series => series.title);
    const newBooksSeries = props.seriesWithNewBooks
      .filter(series => hasSupportedSeriesSource(series))
      .map(series => series.title);
    return buildHomeExamples(readingSeries, newBooksSeries);
  });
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
      @search="search"
      @import-url="navigation.importBook($event, shelfHints)"
      @open-book="navigation.openBook"
    />
  </Panel>
</template>
