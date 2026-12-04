<script setup lang="ts">
  import { computed, watch } from 'vue';
  import BookTextSearchPanel from '@/features/library/catalog/BookTextSearchPanel.vue';
  import { useBookTextSearch } from '@/features/library/catalog/useBookTextSearch';
  import { useBookSearchNavigation } from '@/features/library/catalog/useBookSearchNavigation';
  import { useBookDetails } from '@/features/library/catalog/useBookDetails';
  import { buildCatalogExamples, type CatalogSearchContext } from '@/features/library/catalog/bookSearchMessages';

  /**
   * Pusta lista książek po filtrowaniu: propozycja poszukania książki poza biblioteką asystentem AI.
   * Pole jest wstępnie wypełnione zdaniem z filtrów, ale nic nie wysyła się samo - dopiero „Szukaj”.
   */
  const props = defineProps<{
    context: CatalogSearchContext;
  }>();

  const { text, response, loading, image, shelfHints, search, searchImage, reset } = useBookTextSearch();
  const navigation = useBookSearchNavigation();
  const { openBookDetails } = useBookDetails();

  const examples = computed(() => buildCatalogExamples(props.context));
  // Pierwsze zdanie jest już w polu - jako chipy tylko alternatywy (np. pytania o cykl).
  const alternativeExamples = computed(() => examples.value.slice(1));

  // Nowe filtry = nowe pytanie: stara odpowiedź dotyczyła innej frazy.
  watch(
    () => examples.value[0] ?? '',
    sentence => {
      reset();
      text.value = sentence;
    },
    { immediate: true }
  );
</script>

<template>
  <div class="flex flex-col gap-3 py-2 text-left">
    <p class="flex items-center gap-2 text-surface-700 dark:text-surface-200">
      <i class="pi pi-sparkles text-primary" aria-hidden="true" />
      <span> Nie ma jej w bibliotece? Zapytaj asystenta AI - znajdzie książkę w serwisach i doda ją do katalogu. </span>
    </p>
    <BookTextSearchPanel
      v-model:text="text"
      compact
      :response="response"
      :loading="loading"
      :import-loading="false"
      :importing-url="null"
      :examples="alternativeExamples"
      confirm-label="Dodaj wybraną książkę do biblioteki"
      :image="image"
      @search="search"
      @search-image="searchImage"
      @import-url="navigation.importBook($event, shelfHints)"
      @open-book="navigation.openBook"
      @show-book="openBookDetails"
    />
  </div>
</template>
