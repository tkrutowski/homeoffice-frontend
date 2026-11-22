<script setup lang="ts">
  import { computed, ref, watch } from 'vue';
  import { useRouter } from 'vue-router';
  import BookTextSearchPanel from '@/features/library/catalog/BookTextSearchPanel.vue';
  import { useBookTextSearch } from '@/features/library/catalog/useBookTextSearch';
  import { bookImportLocation } from '@/features/library/catalog/bookImportRoute';
  import { buildSeriesExamples, buildSeriesSentence } from '@/features/library/catalog/bookSearchMessages';
  import type { BookQueryIntent } from '@/features/library/catalog/types';
  import type { Series } from '@/features/library/shelf/types';

  /**
   * Asystent AI dla wybranego cyklu: szybkie pytania bez pisania + okno z wyszukiwaniem zdaniem.
   * Import tomu przenosi do formularza „Nowa książka” (tam kolejka okien autor / cykl / półka).
   */
  const props = defineProps<{
    series: Series;
  }>();

  const router = useRouter();
  const { text, response, loading, shelfHints, ask, search, reset } = useBookTextSearch();

  const dialogVisible = ref(false);

  /** Backend czyta tomy tylko z lubimyczytac.pl - bez takiego adresu odpowiedź to zawsze NO_SUPPORTED_SOURCE. */
  const hasSupportedSource = computed(() => (props.series.url ?? '').toLowerCase().includes('lubimyczytac'));

  const quickQuestions: { intent: BookQueryIntent; label: string; icon: string }[] = [
    { intent: 'SERIES_NEXT', label: 'Następny tom', icon: 'pi pi-forward' },
    { intent: 'SERIES_UNREAD', label: 'Nieprzeczytane', icon: 'pi pi-eye-slash' },
    { intent: 'SERIES_ALL', label: 'Wszystkie tomy', icon: 'pi pi-list' },
  ];

  const examples = computed(() => buildSeriesExamples(props.series.title));
  const placeholder = computed(() => `Np. ${buildSeriesSentence('SERIES_NEXT', props.series.title).toLowerCase()}`);

  // Odpowiedź dotyczy konkretnego cyklu - po zmianie wyboru nie pokazujemy starej.
  watch(
    () => props.series.id,
    () => {
      dialogVisible.value = false;
      reset();
    }
  );

  function askQuick(intent: BookQueryIntent) {
    dialogVisible.value = true;
    void ask(buildSeriesSentence(intent, props.series.title));
  }

  function openDialog() {
    dialogVisible.value = true;
  }

  function importBook(url: string) {
    dialogVisible.value = false;
    void router.push(bookImportLocation(url, shelfHints.value));
  }

  function openBook(bookId: number) {
    dialogVisible.value = false;
    void router.push({ name: 'Book', params: { isEdit: 'true', bookId } });
  }
</script>

<template>
  <div
    class="mb-4 flex flex-wrap items-center gap-2 rounded-lg border border-surface-200 bg-surface-0 p-3 dark:border-surface-700 dark:bg-surface-900"
    role="group"
    aria-label="Asystent AI dla cyklu"
  >
    <span class="mr-1 flex items-center gap-2 text-sm font-medium text-surface-700 dark:text-surface-200">
      <i class="pi pi-sparkles text-primary" aria-hidden="true" />
      Zapytaj asystenta:
    </span>
    <Button
      v-for="question in quickQuestions"
      :key="question.intent"
      :label="question.label"
      :icon="question.icon"
      size="small"
      outlined
      :disabled="loading || !hasSupportedSource"
      @click="askQuick(question.intent)"
    />
    <Button label="Własne pytanie…" icon="pi pi-comment" size="small" text :disabled="loading" @click="openDialog" />
    <Button
      v-if="response && !dialogVisible"
      label="Pokaż ostatnią odpowiedź"
      icon="pi pi-history"
      size="small"
      text
      severity="secondary"
      @click="openDialog"
    />
    <p v-if="!hasSupportedSource" class="w-full text-sm text-surface-600 dark:text-surface-400">
      Szybkie pytania wymagają adresu cyklu z lubimyczytac.pl - dodaj go w edycji cyklu.
    </p>
  </div>

  <Dialog
    v-model:visible="dialogVisible"
    :header="`Asystent AI - cykl: ${series.title}`"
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
