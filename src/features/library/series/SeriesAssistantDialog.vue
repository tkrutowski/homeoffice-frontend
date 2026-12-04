<script setup lang="ts">
  import { computed, ref, watch } from 'vue';
  import BookTextSearchPanel from '@/features/library/catalog/BookTextSearchPanel.vue';
  import SeriesAnswerView from '@/features/library/catalog/SeriesAnswerView.vue';
  import { useBookTextSearch } from '@/features/library/catalog/useBookTextSearch';
  import { useBookSearchNavigation } from '@/features/library/catalog/useBookSearchNavigation';
  import { useBookDetails } from '@/features/library/catalog/useBookDetails';
  import { buildSeriesSentence } from '@/features/library/catalog/bookSearchMessages';
  import type { BookQueryIntent, BookTextSearchResponse } from '@/features/library/catalog/types';
  import type { Series } from '@/features/library/shelf/types';
  import { hasSupportedSeriesSource } from '@/features/library/series/seriesSource';
  import { useSeriesVolumeItems } from '@/features/library/series/useSeriesVolumeItems';
  import { VOLUME_STATE_SEGMENT } from '@/features/library/series/seriesVolumes';

  /**
   * „Zapytaj o cykl” - asystent AI dla jednego cyklu (strona cyklu, półka „Czytam” - „Co dalej?”).
   * Zakładki Następny tom / Nieprzeczytane / Wszystkie tomy: odpowiedź każdej jest zapamiętana do zmiany cyklu,
   * więc powrót do zakładki nie wywołuje AI ponownie („Zapytaj ponownie” - nowe wywołanie). Własne pytanie
   * w polu na dole - odpowiedź w zakładce „Twoje pytanie”. Pasek postępu z katalogu i nowych tomów (bez AI).
   * Tom z biblioteki otwiera kartę książki, tom spoza biblioteki - formularz z importem i powrotem tutaj.
   * Telefon: pełny ekran ze strzałką ←.
   */
  const visible = defineModel<boolean>('visible', { default: false });

  const props = defineProps<{
    series: Series | null;
  }>();

  type Tab = 'SERIES_NEXT' | 'SERIES_UNREAD' | 'SERIES_ALL' | 'CUSTOM';
  const QUICK_TABS: { value: Exclude<Tab, 'CUSTOM'>; label: string; short: string }[] = [
    { value: 'SERIES_NEXT', label: 'Następny tom', short: 'Następny' },
    { value: 'SERIES_UNREAD', label: 'Nieprzeczytane', short: 'Nieprzeczytane' },
    { value: 'SERIES_ALL', label: 'Wszystkie tomy', short: 'Wszystkie' },
  ];

  const navigation = useBookSearchNavigation();
  const { openBookDetails } = useBookDetails();
  const { text, response, loading, shelfHints, search } = useBookTextSearch();

  const answers = ref<Partial<Record<Tab, BookTextSearchResponse>>>({});
  const activeTab = ref<Tab>('SERIES_NEXT');
  /** Zakładka, dla której właśnie trwa pytanie (spinner tylko tam). */
  const pendingTab = ref<Tab | null>(null);

  const canAskQuick = computed(() => hasSupportedSeriesSource(props.series));
  const activeAnswer = computed(() => answers.value[activeTab.value] ?? null);
  const tabs = computed(() =>
    answers.value.CUSTOM
      ? [...QUICK_TABS, { value: 'CUSTOM' as const, label: 'Twoje pytanie', short: 'Twoje' }]
      : QUICK_TABS
  );

  // Odpowiedzi dotyczą konkretnego cyklu - po zmianie cyklu zapominamy je.
  watch(
    () => props.series?.id,
    () => {
      answers.value = {};
      activeTab.value = 'SERIES_NEXT';
      text.value = '';
    }
  );

  /** Jedno wywołanie AI; odpowiedź zapamiętana pod zakładką (po błędzie zostaje poprzednia). */
  async function runAsk(tab: Tab, sentence: string) {
    if (loading.value) return;
    activeTab.value = tab;
    pendingTab.value = tab;
    const before = response.value;
    try {
      await search(sentence);
    } finally {
      pendingTab.value = null;
    }
    if (response.value && response.value !== before) answers.value = { ...answers.value, [tab]: response.value };
  }

  function askQuick(intent: Exclude<Tab, 'CUSTOM'>) {
    if (!props.series || !canAskQuick.value) return;
    void runAsk(intent, buildSeriesSentence(intent, props.series.title));
  }

  /** Zakładka: zapamiętana odpowiedź albo (pierwszy raz) pytanie do AI. */
  function selectTab(tab: Tab) {
    if (tab === 'CUSTOM' || answers.value[tab]) {
      activeTab.value = tab;
      return;
    }
    askQuick(tab);
  }

  function askAgain() {
    if (activeTab.value === 'CUSTOM') {
      const sentence = text.value.trim();
      if (sentence) void runAsk('CUSTOM', sentence);
    } else {
      askQuick(activeTab.value);
    }
  }

  function askCustom(sentence: string) {
    void runAsk('CUSTOM', sentence);
  }

  /** Ponowienie z odpowiedzi (wybór cyklu przy niejednoznaczności, „Pokaż wszystkie tomy”). */
  function askFromAnswer(sentence: string) {
    text.value = sentence;
    void runAsk('CUSTOM', sentence);
  }

  /** Otwiera okno na zakładce i (jeśli jeszcze nie pytano) zadaje gotowe pytanie - jedno wywołanie AI. */
  function askAbout(intent: BookQueryIntent) {
    if (!props.series) return;
    visible.value = true;
    if (intent === 'FIND_BOOK') return;
    selectTab(intent);
  }

  function importBook(url: string) {
    visible.value = false;
    navigation.importBook(url, shelfHints.value);
  }

  function showBook(bookId: number) {
    visible.value = false;
    openBookDetails(bookId);
  }

  // Pasek postępu: te same dane co lista tomów na stronie cyklu, pobierane tylko przy otwartym oknie.
  const progressSeriesId = computed(() => (visible.value && props.series ? props.series.id : 0));
  const { items: volumeItems, progressLabel } = useSeriesVolumeItems(progressSeriesId);

  const isQuickTab = computed(() => activeTab.value !== 'CUSTOM');
  const activeLoading = computed(() => loading.value && pendingTab.value === activeTab.value);

  defineExpose({ askAbout, loading });
</script>

<template>
  <Dialog
    v-model:visible="visible"
    modal
    dismissable-mask
    :draggable="false"
    class="md:w-[95vw] md:max-w-170"
    :pt="{
      root: {
        class:
          'max-md:m-0! max-md:h-dvh! max-md:max-h-none! max-md:w-screen! max-md:max-w-none! max-md:rounded-none! max-md:border-0!',
      },
      header: { class: 'items-start! max-md:px-2! max-md:py-2!' },
      content: { class: 'flex flex-col gap-4 md:min-h-96' },
      footer: { class: 'border-t border-surface-200 pt-3! dark:border-surface-700' },
      pcCloseButton: { root: { class: 'max-md:hidden!' } },
    }"
  >
    <template #header>
      <div class="flex min-w-0 items-center gap-1">
        <Button
          icon="pi pi-arrow-left"
          text
          rounded
          severity="secondary"
          class="h-11 w-11 shrink-0 md:hidden"
          aria-label="Wstecz"
          @click="visible = false"
        />
        <div class="min-w-0">
          <h2 class="text-lg font-bold text-surface-900 md:text-xl dark:text-surface-0">
            <span class="text-primary" aria-hidden="true">✦</span> Zapytaj o cykl
          </h2>
          <p class="truncate text-sm text-surface-600 dark:text-surface-400">
            {{ series?.title }}<template v-if="volumeItems.length"> · {{ progressLabel }}</template>
          </p>
        </div>
      </div>
    </template>

    <!-- ZAKŁADKI -->
    <div
      class="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-0.5 [scrollbar-width:none]"
      role="tablist"
      aria-label="Pytanie o cykl"
    >
      <button
        v-for="tab in tabs"
        :key="tab.value"
        type="button"
        role="tab"
        class="h-9 shrink-0 rounded-full border px-3.5 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50"
        :class="
          activeTab === tab.value
            ? 'border-primary bg-primary text-primary-contrast'
            : 'border-surface-300 text-surface-700 hover:border-surface-400 dark:border-surface-600 dark:text-surface-200'
        "
        :aria-selected="activeTab === tab.value"
        :disabled="(tab.value !== 'CUSTOM' && !canAskQuick) || (loading && activeTab !== tab.value)"
        @click="selectTab(tab.value)"
      >
        <span class="md:hidden">{{ tab.short }}</span
        ><span class="max-md:hidden">{{ tab.label }}</span>
      </button>
    </div>
    <p v-if="!canAskQuick" class="text-sm text-surface-600 dark:text-surface-400">
      Szybkie pytania wymagają adresu cyklu z lubimyczytac.pl - dodaj go w edycji cyklu. Własne pytanie działa bez
      niego.
    </p>

    <!-- POSTĘP (bez AI) -->
    <div v-if="volumeItems.length" class="flex gap-1" aria-hidden="true">
      <span
        v-for="item in volumeItems"
        :key="item.key"
        class="h-2 min-w-0 flex-1 rounded-full"
        :class="VOLUME_STATE_SEGMENT[item.state]"
      />
    </div>

    <!-- ODPOWIEDŹ -->
    <div role="tabpanel" aria-live="polite" :aria-busy="activeLoading" class="flex flex-col gap-3">
      <p v-if="activeLoading" class="flex items-center gap-3 py-6 text-sm text-surface-600 dark:text-surface-400">
        <i class="pi pi-spin pi-spinner" aria-hidden="true" />
        Pytam asystenta… To może potrwać kilkanaście sekund.
      </p>
      <template v-else-if="activeAnswer">
        <SeriesAnswerView
          v-if="isQuickTab && activeAnswer.series"
          :intent="activeAnswer.intent"
          :answer="activeAnswer.series"
          hide-title
          :busy="loading"
          @ask="askFromAnswer"
          @import-url="importBook"
          @open-book="showBook"
        />
        <!-- Własne pytanie: książka albo inny cykl - pełny widok wyników panelu. -->
        <BookTextSearchPanel
          v-else
          v-model:text="text"
          compact
          part="results"
          :response="activeAnswer"
          :loading="false"
          :import-loading="false"
          :importing-url="null"
          confirm-label="Dodaj do biblioteki"
          @search="askFromAnswer"
          @import-url="importBook"
          @show-book="showBook"
        />
        <Button
          :label="activeTab === 'CUSTOM' ? 'Zapytaj ponownie' : 'Zapytaj ponownie (nowa odpowiedź AI)'"
          icon="pi pi-refresh"
          text
          size="small"
          severity="secondary"
          class="self-start"
          :disabled="loading"
          @click="askAgain"
        />
      </template>
      <p v-else-if="!canAskQuick" class="py-4 text-sm text-surface-600 dark:text-surface-400">
        Zadaj pytanie w polu poniżej.
      </p>
    </div>

    <template #footer>
      <BookTextSearchPanel
        v-model:text="text"
        compact
        part="input"
        class="w-full"
        :response="null"
        :loading="loading"
        :import-loading="false"
        :importing-url="null"
        :examples="[]"
        :placeholder="series ? `Zapytaj o coś innego w cyklu ${series.title}…` : 'Zapytaj o coś innego…'"
        @search="askCustom"
      />
    </template>
  </Dialog>
</template>
