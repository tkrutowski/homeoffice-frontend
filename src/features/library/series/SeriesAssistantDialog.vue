<script setup lang="ts">
  import { computed, watch } from 'vue';
  import { useRoute, useRouter } from 'vue-router';
  import BookTextSearchPanel from '@/features/library/catalog/BookTextSearchPanel.vue';
  import { useBookTextSearch } from '@/features/library/catalog/useBookTextSearch';
  import { bookEditLocation, bookImportLocation } from '@/features/library/catalog/bookImportRoute';
  import { buildSeriesExamples, buildSeriesSentence } from '@/features/library/catalog/bookSearchMessages';
  import type { BookQueryIntent } from '@/features/library/catalog/types';
  import type { Series } from '@/features/library/shelf/types';

  /**
   * Okno asystenta AI dla jednego cyklu (widok cykli, półka „Czytam teraz”).
   * Import tomu przenosi do formularza „Nowa książka” (tam kolejka okien autor / cykl / półka),
   * „Otwórz w bibliotece” - do edycji książki. Oba z `returnTo`: „Wróć” i zapis wracają na bieżącą stronę.
   */
  const visible = defineModel<boolean>('visible', { default: false });

  const props = defineProps<{
    series: Series | null;
  }>();

  const router = useRouter();
  const route = useRoute();
  const { text, response, loading, shelfHints, ask, search, reset } = useBookTextSearch();

  const examples = computed(() => (props.series ? buildSeriesExamples(props.series.title) : []));
  const placeholder = computed(() =>
    props.series ? `Np. ${buildSeriesSentence('SERIES_NEXT', props.series.title).toLowerCase()}` : undefined
  );

  // Odpowiedź dotyczy konkretnego cyklu - po zmianie cyklu nie pokazujemy starej.
  watch(
    () => props.series?.id,
    () => reset()
  );

  /** Otwiera okno i od razu zadaje gotowe pytanie o cykl (wyraźna akcja użytkownika = jedno wywołanie AI). */
  function askAbout(intent: BookQueryIntent) {
    if (!props.series) return;
    visible.value = true;
    void ask(buildSeriesSentence(intent, props.series.title));
  }

  function importBook(url: string) {
    visible.value = false;
    void router.push(bookImportLocation(url, shelfHints.value, route.fullPath));
  }

  function openBook(bookId: number) {
    visible.value = false;
    void router.push(bookEditLocation(bookId, route.fullPath));
  }

  defineExpose({ askAbout, loading, response });
</script>

<template>
  <Dialog
    v-model:visible="visible"
    :header="series ? `Asystent AI - cykl: ${series.title}` : 'Asystent AI'"
    modal
    dismissable-mask
    class="w-[95vw] max-w-3xl"
  >
    <BookTextSearchPanel
      v-model:text="text"
      compact
      :response="response"
      :loading="loading"
      :import-loading="false"
      :importing-url="null"
      :examples="examples"
      :placeholder="placeholder"
      confirm-label="Dodaj wybraną książkę do biblioteki"
      @search="search"
      @import-url="importBook"
      @open-book="openBook"
    />
  </Dialog>
</template>
