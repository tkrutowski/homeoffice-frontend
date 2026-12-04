<script setup lang="ts">
  import { computed, onMounted, ref, watch } from 'vue';
  import { useRoute, useRouter, type LocationQuery } from 'vue-router';
  import BookTextSearchPanel from '@/features/library/catalog/BookTextSearchPanel.vue';
  import { useBookTextSearch } from '@/features/library/catalog/useBookTextSearch';
  import { useBookSearchNavigation } from '@/features/library/catalog/useBookSearchNavigation';
  import { useLibraryAskExamples } from '@/features/library/home/useLibraryAskExamples';
  import { useRecentAsks } from '@/features/library/home/useRecentAsks';
  import { useBookDetails } from '@/features/library/catalog/useBookDetails';
  import { seriesWithNewBooks, useSeriesListQuery } from '@/features/library/series/queries/useSeriesQueries';
  import { useUserbooksByStatusAndYearQuery } from '@/features/library/shelf/queries/useUserbooksQueries';
  import { ReadingStatus } from '@/features/library/shelf/types';
  import { UtilsService } from '@/service/UtilsService';

  /**
   * „Zapytaj bibliotekę” z menu Library - to samo co panel na stronie głównej, dostępne z każdego widoku.
   * Dane do przykładów (czytane teraz, cykle z nowościami) pobierane dopiero po pierwszym otwarciu.
   * Odpowiedź zostaje do opuszczenia strony - można zamknąć okno i wrócić do wyników.
   *
   * Telefon: widok na pełny ekran ze strzałką ←. Otwarcie dopisuje `?ask=1` do adresu, więc systemowe „wstecz”
   * zamyka okno zamiast opuszczać stronę pod spodem. Skróty z tablicy: `open('voice')`, `openWithImage(file)`.
   */
  const visible = defineModel<boolean>('visible', { default: false });

  const { text, response, loading, image, shelfHints, search: runSearch, searchImage } = useBookTextSearch();
  const navigation = useBookSearchNavigation();
  const { openBookDetails } = useBookDetails();
  const { recent, remember, clear: clearRecent } = useRecentAsks();

  /** Każde wysłane pytanie trafia do „Ostatnich pytań”. */
  function search(sentence: string) {
    remember(sentence);
    return runSearch(sentence);
  }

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

  //
  // OTWIERANIE (skróty)
  //
  /** Zachowanie panelu po otwarciu; domyślnie kursor w polu (klawiatura z własnym mikrofonem na telefonie). */
  const autostart = ref<'focus' | 'voice' | null>('focus');

  /** Wołać synchronicznie z kliknięcia - inaczej telefon nie wysunie klawiatury (patrz `primeSoftKeyboard`). */
  function open(mode: 'focus' | 'voice' = 'focus') {
    if (mode === 'focus') UtilsService.primeSoftKeyboard();
    autostart.value = mode;
    visible.value = true;
  }

  /** Zdanie wpisane w polu w menu (Enter) - okno od razu szuka. */
  function openWithText(sentence: string) {
    autostart.value = null;
    text.value = sentence;
    visible.value = true;
    void search(sentence);
  }

  /** Gotowe zdanie w polu, bez wysyłania (np. „znajdź książki autora …”) - każde pytanie kosztuje model AI. */
  function openWithDraft(sentence: string) {
    UtilsService.primeSoftKeyboard();
    autostart.value = 'focus';
    text.value = sentence;
    visible.value = true;
  }

  /** Zdjęcie wybrane już na tablicy - okno pokazuje postęp i wynik. */
  function openWithImage(file: File) {
    autostart.value = null;
    visible.value = true;
    void searchImage(file);
  }

  //
  // HISTORIA PRZEGLĄDARKI (`?ask=1`)
  //
  const ASK_QUERY_KEY = 'ask';
  const route = useRoute();
  const router = useRouter();
  const hasAskQuery = () => route.query[ASK_QUERY_KEY] === '1';

  function queryWithoutAsk(): LocationQuery {
    const query = { ...route.query };
    delete query[ASK_QUERY_KEY];
    return query;
  }

  watch(visible, isOpen => {
    if (isOpen && !hasAskQuery()) {
      void router.push({ query: { ...route.query, [ASK_QUERY_KEY]: '1' } });
    } else if (!isOpen) {
      autostart.value = 'focus';
      // Zamknięcie strzałką / krzyżykiem / maską - zdejmij wpis z historii, który dodało otwarcie.
      if (hasAskQuery()) router.back();
    }
  });

  // Systemowe „wstecz” (albo „dalej” na inny adres) zamyka okno.
  watch(
    () => route.query[ASK_QUERY_KEY],
    value => {
      if (value !== '1' && visible.value) visible.value = false;
    }
  );

  // Odświeżenie strony z `?ask=1` - wyniki nie przetrwały, więc nie otwieramy pustego okna; sprzątamy adres.
  onMounted(() => {
    if (hasAskQuery() && !visible.value) void router.replace({ query: queryWithoutAsk() });
  });

  /** Przejście do formularza: najpierw zdejmij `?ask=1` (bez `back`), żeby `returnTo` wskazywał czystą stronę. */
  async function closeForNavigation() {
    if (hasAskQuery()) await router.replace({ query: queryWithoutAsk() });
    visible.value = false;
  }

  async function importBook(url: string) {
    await closeForNavigation();
    navigation.importBook(url, shelfHints.value);
  }

  async function openBook(bookId: number) {
    await closeForNavigation();
    navigation.openBook(bookId);
  }

  /** Wynik już jest w katalogu - karta książki zamiast formularza. */
  async function showBook(bookId: number) {
    await closeForNavigation();
    openBookDetails(bookId);
  }

  defineExpose({ open, openWithText, openWithDraft, openWithImage });
</script>

<template>
  <!-- Telefon: pełny ekran ze strzałką ←; od md zwykłe okno z krzyżykiem. -->
  <Dialog
    v-model:visible="visible"
    modal
    dismissable-mask
    :focus-on-show="autostart !== 'voice'"
    class="md:w-[95vw] md:max-w-3xl"
    :pt="{
      root: {
        class:
          'max-md:m-0! max-md:h-dvh! max-md:max-h-none! max-md:w-screen! max-md:max-w-none! max-md:rounded-none! max-md:border-0!',
      },
      header: { class: 'max-md:px-2! max-md:py-2!' },
      pcCloseButton: { root: { class: 'max-md:hidden!' } },
    }"
  >
    <template #header>
      <div class="flex items-center gap-1">
        <Button
          icon="pi pi-arrow-left"
          text
          rounded
          severity="secondary"
          class="h-11 w-11 md:hidden"
          aria-label="Wstecz"
          @click="visible = false"
        />
        <span class="text-xl font-semibold text-surface-900 dark:text-surface-0">
          <span class="text-primary" aria-hidden="true">✦</span> Zapytaj bibliotekę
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
      confirm-label="Dodaj do biblioteki"
      :image="image"
      :autostart="autostart"
      :recent="recent"
      placeholder="Np. znajdź książki autora Remigiusz Mróz"
      @search="search"
      @search-image="searchImage"
      @import-url="importBook"
      @open-book="openBook"
      @show-book="showBook"
      @clear-recent="clearRecent"
    />
  </Dialog>
</template>
