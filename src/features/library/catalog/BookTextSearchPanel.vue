<script setup lang="ts">
  import { computed, nextTick, ref, useId, watch, type ComponentPublicInstance } from 'vue';
  import OfficeIconButton from '@/components/OfficeIconButton.vue';
  import FormSectionCard from '@/components/FormSectionCard.vue';
  import SeriesAnswerView from '@/features/library/catalog/SeriesAnswerView.vue';
  import { ptFieldInputTextInField } from '@/config/formFieldPt';
  import { ChatBubbleLeftRightIcon, MicrophoneIcon } from '@heroicons/vue/24/outline';
  import { useSpeechRecognition } from '@/composables/useSpeechRecognition';
  import { TranslationService } from '@/service/TranslationService';
  import {
    BOOK_QUERY_INTENT_LABELS,
    BOOK_SEARCH_EXAMPLES,
    BOOK_SEARCH_MAX_LENGTH,
    getBookSourceLabel,
  } from '@/features/library/catalog/bookSearchMessages';
  import type { BookSearchResult, BookTextSearchResponse } from '@/features/library/catalog/types';

  const SPEECH_PRIVACY_NOTE = 'W Chrome rozpoznawanie mowy wysyła nagranie do serwerów Google.';

  /** Tekst zostaje w polu po wyszukaniu, żeby dało się go poprawić i wysłać ponownie. */
  const text = defineModel<string>('text', { default: '' });

  const props = withDefaults(
    defineProps<{
      /** Ostatnia odpowiedź backendu albo null, gdy jeszcze nie szukano. */
      response: BookTextSearchResponse | null;
      /** Trwa wyszukiwanie zdaniem. */
      loading: boolean;
      /** Trwa import książki po URL (wybrany kandydat / tom cyklu). */
      importLoading: boolean;
      importingUrl: string | null;
      /** Klikalne przykłady zdań dopasowane do miejsca użycia (np. do wybranego cyklu). */
      examples?: string[];
      placeholder?: string;
      /** Bez karty, tytułu i opisu - do osadzenia w oknie dialogowym albo w mniejszym miejscu. */
      compact?: boolean;
      /** Etykieta przycisku potwierdzenia kandydata (zależy od tego, co dzieje się po imporcie). */
      confirmLabel?: string;
    }>(),
    {
      examples: () => BOOK_SEARCH_EXAMPLES,
      placeholder: 'Np. znajdź następną książkę z cyklu Bezimienny',
      compact: false,
      confirmLabel: 'Wypełnij formularz wybraną książką',
    }
  );

  // Panel może wystąpić kilka razy na stronie (np. w oknie dialogowym) - unikalne id dla etykiet ARIA.
  const uid = useId();
  const inputId = `book-text-search-input-${uid}`;
  const hintId = `book-text-search-hint-${uid}`;

  const emit = defineEmits<{
    search: [text: string];
    importUrl: [url: string];
    openBook: [bookId: number];
  }>();

  const busy = computed(() => props.loading || props.importLoading);
  const trimmedText = computed(() => text.value.trim());
  const isTooLong = computed(() => text.value.length > BOOK_SEARCH_MAX_LENGTH);
  const showEmptyError = ref(false);

  const inputRef = ref<ComponentPublicInstance | null>(null);

  function focusInput() {
    (inputRef.value?.$el as HTMLElement | undefined)?.focus();
  }

  //
  // MOWA
  //
  const {
    isSupported: isSpeechSupported,
    isListening,
    errorMessage: speechError,
    toggle: toggleListening,
    stop: stopListening,
  } = useSpeechRecognition({
    onResult: transcript => {
      text.value = transcript;
      showEmptyError.value = false;
    },
    onEnd: () => void nextTick(focusInput),
  });

  //
  // WYSYŁKA
  //
  function submit() {
    if (busy.value) return;
    if (isListening.value) stopListening();
    if (trimmedText.value.length === 0) {
      showEmptyError.value = true;
      return;
    }
    if (isTooLong.value) return;
    showEmptyError.value = false;
    emit('search', trimmedText.value);
  }

  /** Ponowienie pytania gotowym zdaniem (wybór cyklu przy niejednoznaczności, „pokaż wszystkie”). */
  function ask(sentence: string) {
    if (busy.value) return;
    // Zdanie idzie wprost do emit: model sterowany przez rodzica odświeży `text` dopiero po jego renderze.
    text.value = sentence;
    showEmptyError.value = false;
    emit('search', sentence);
  }

  function useExample(example: string) {
    text.value = example;
    showEmptyError.value = false;
    focusInput();
  }

  watch(text, value => {
    if (value.trim().length > 0) showEmptyError.value = false;
  });

  //
  // ZROZUMIAŁEM...
  //
  const understood = computed<{ label: string; value: string }[]>(() => {
    const response = props.response;
    if (!response) return [];
    const { title, author, series, editionType, ownershipStatus } = response.query;
    const rows: { label: string; value: string | null }[] = [
      { label: 'Intencja', value: BOOK_QUERY_INTENT_LABELS[response.intent] },
      { label: 'Tytuł', value: title },
      { label: 'Autor', value: author },
      { label: 'Cykl', value: series },
      { label: 'Rodzaj wydania', value: editionType && TranslationService.translateEnum('EditionType', editionType) },
      {
        label: 'Status posiadania',
        value: ownershipStatus && TranslationService.translateEnum('OwnershipStatus', ownershipStatus),
      },
    ];
    return rows.filter((row): row is { label: string; value: string } => !!row.value);
  });

  //
  // KANDYDACI (FIND_BOOK)
  //
  /** Indeks `bestMatch` na liście kandydatów; null = niejednoznaczne, nic nie zaznaczamy. */
  const bestMatchIndex = computed<number | null>(() => {
    const response = props.response;
    if (!response?.bestMatch) return null;
    const bestUrl = response.bestMatch.url;
    const index = response.candidates.findIndex(candidate => candidate.url === bestUrl);
    return index >= 0 ? index : null;
  });

  const selectedIndex = ref<number | null>(null);
  watch(
    () => props.response,
    () => {
      selectedIndex.value = bestMatchIndex.value;
    },
    { immediate: true }
  );

  const selectedCandidate = computed<BookSearchResult | null>(() =>
    selectedIndex.value === null ? null : (props.response?.candidates[selectedIndex.value] ?? null)
  );

  const findBookEmptyMessage = computed(() =>
    props.response?.query.title === null
      ? 'Nie rozpoznałem tytułu książki. Podaj go wyraźniej, np. »znajdź mi książkę Rodzinny interes autora Chmielarz«.'
      : 'Nic nie znaleziono. Popraw tytuł lub autora i spróbuj ponownie.'
  );

  function confirmCandidate() {
    if (selectedCandidate.value && !busy.value) emit('importUrl', selectedCandidate.value.url);
  }
</script>

<template>
  <component
    :is="compact ? 'div' : FormSectionCard"
    v-bind="
      compact
        ? {}
        : {
            title: 'Wyszukiwanie zdaniem',
            icon: ChatBubbleLeftRightIcon,
            description: 'Wpisz albo podyktuj, czego szukasz: książkę po tytule i autorze albo tomy cyklu.',
            class: 'mb-6',
          }
    "
  >
    <div class="flex flex-col gap-2">
      <label class="text-sm text-surface-600 dark:text-surface-400" :for="inputId">Zapytanie</label>
      <div class="flex items-center gap-2">
        <div
          class="min-w-0 flex-1 overflow-hidden rounded-lg border border-surface-300 bg-surface-0 transition-colors focus-within:border-primary dark:border-surface-600 dark:bg-surface-950"
          :class="{ 'border-red-500 dark:border-red-400': showEmptyError || isTooLong }"
        >
          <InputText
            :id="inputId"
            ref="inputRef"
            v-model="text"
            :placeholder="placeholder"
            autocomplete="off"
            enterkeyhint="search"
            :disabled="busy"
            :readonly="isListening"
            :invalid="showEmptyError || isTooLong"
            :aria-describedby="hintId"
            :pt="ptFieldInputTextInField"
            class="w-full"
            @keydown.enter.prevent="submit"
          />
        </div>
        <OfficeIconButton
          v-if="isSpeechSupported"
          class="h-11 w-11 shrink-0 p-0 text-primary"
          :title="`${isListening ? 'Zatrzymaj dyktowanie' : 'Dyktuj zapytanie'}. ${SPEECH_PRIVACY_NOTE}`"
          :aria-label="isListening ? 'Zatrzymaj dyktowanie' : 'Dyktuj zapytanie'"
          :aria-pressed="isListening"
          :active="isListening"
          :attention="isListening"
          :btn-disabled="busy"
          @click="toggleListening"
        >
          <template #icon>
            <MicrophoneIcon aria-hidden="true" />
          </template>
        </OfficeIconButton>
        <OfficeIconButton
          title="Szukaj"
          aria-label="Szukaj"
          icon="pi pi-search"
          class="h-11 w-11 shrink-0 p-0 text-primary"
          :loading="loading"
          :btn-disabled="busy || isTooLong"
          @click="submit"
        />
      </div>

      <div :id="hintId" class="flex items-start justify-between gap-3 text-sm">
        <div class="min-w-0">
          <p v-if="showEmptyError" class="text-red-600 dark:text-red-400">Wpisz albo podyktuj zapytanie.</p>
          <p v-else-if="isTooLong" class="text-red-600 dark:text-red-400">
            Zapytanie może mieć najwyżej {{ BOOK_SEARCH_MAX_LENGTH }} znaków.
          </p>
          <p v-else-if="isSpeechSupported" class="text-surface-600 dark:text-surface-400">
            {{ SPEECH_PRIVACY_NOTE }}
          </p>
        </div>
        <span
          class="shrink-0 tabular-nums"
          :class="isTooLong ? 'text-red-600 dark:text-red-400' : 'text-surface-600 dark:text-surface-400'"
        >
          {{ text.length }}/{{ BOOK_SEARCH_MAX_LENGTH }}
        </span>
      </div>

      <!-- Stan nasłuchu ogłaszany czytnikom ekranu; element stale w DOM, zmienia się tylko treść. -->
      <p role="status" aria-live="polite" class="text-sm font-medium text-primary" :class="{ 'sr-only': !isListening }">
        {{ isListening ? 'Nasłuchuję… mów teraz.' : '' }}
      </p>
      <p v-if="speechError" role="alert" class="text-sm text-red-600 dark:text-red-400">{{ speechError }}</p>

      <div v-if="examples.length > 0" class="mt-1 flex flex-wrap gap-2" role="group" aria-label="Przykłady zapytań">
        <button
          v-for="example in examples"
          :key="example"
          type="button"
          class="rounded-full border border-surface-300 bg-surface-0 px-3 py-1 text-left text-sm text-surface-700 transition-colors hover:border-primary hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-60 dark:border-surface-600 dark:bg-surface-950 dark:text-surface-200"
          :disabled="busy"
          @click="useExample(example)"
        >
          {{ example }}
        </button>
      </div>
    </div>

    <div aria-live="polite" :aria-busy="loading">
      <p v-if="loading" class="mt-4 flex items-center gap-2 text-sm text-surface-600 dark:text-surface-400">
        <i class="pi pi-spin pi-spinner" aria-hidden="true" />
        Szukam… To może potrwać kilkanaście sekund.
      </p>

      <div v-else-if="response" class="mt-4 flex flex-col gap-4">
        <!-- ZROZUMIAŁEM -->
        <div class="rounded-lg border border-surface-200 bg-surface-0 p-3 dark:border-surface-700 dark:bg-surface-950">
          <p class="mb-2 text-sm font-medium text-surface-900 dark:text-surface-0">Zrozumiałem:</p>
          <dl class="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
            <template v-for="row in understood" :key="row.label">
              <dt class="text-surface-600 dark:text-surface-400">{{ row.label }}</dt>
              <dd class="wrap-break-word min-w-0 text-surface-900 dark:text-surface-0">{{ row.value }}</dd>
            </template>
          </dl>
        </div>

        <!-- FIND_BOOK -->
        <template v-if="response.intent === 'FIND_BOOK'">
          <p
            v-if="response.candidates.length === 0"
            role="status"
            class="text-sm text-surface-700 dark:text-surface-200"
          >
            {{ findBookEmptyMessage }}
          </p>
          <div v-else class="flex flex-col gap-3">
            <p class="text-sm text-surface-600 dark:text-surface-400">
              {{
                bestMatchIndex === null
                  ? 'Pasuje kilka książek. Wybierz właściwą.'
                  : 'Zaznaczyłem najlepsze dopasowanie. Potwierdź je albo wybierz inną książkę.'
              }}
            </p>
            <ul class="flex flex-col gap-2">
              <li v-for="(candidate, index) in response.candidates" :key="index">
                <button
                  type="button"
                  class="flex w-full gap-3 rounded-lg border p-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-60"
                  :class="
                    selectedIndex === index
                      ? 'border-primary bg-primary-50 dark:bg-primary-950'
                      : 'border-surface-200 bg-surface-0 hover:border-surface-400 dark:border-surface-700 dark:bg-surface-950 dark:hover:border-surface-500'
                  "
                  :aria-pressed="selectedIndex === index"
                  :disabled="busy"
                  @click="selectedIndex = index"
                >
                  <img
                    v-if="candidate.cover"
                    :src="candidate.cover"
                    alt=""
                    loading="lazy"
                    class="h-20 w-14 shrink-0 rounded-sm object-cover"
                  />
                  <span
                    v-else
                    class="flex h-20 w-14 shrink-0 items-center justify-center rounded-sm bg-surface-200 text-surface-500 dark:bg-surface-800 dark:text-surface-400"
                    aria-hidden="true"
                  >
                    <i class="pi pi-book" />
                  </span>
                  <span class="flex min-w-0 flex-1 flex-col gap-1">
                    <span class="wrap-break-word font-medium text-surface-900 dark:text-surface-0">
                      {{ candidate.title }}
                    </span>
                    <span class="wrap-break-word text-sm text-surface-600 dark:text-surface-400">
                      {{ candidate.authors }}
                    </span>
                    <span
                      v-if="candidate.series"
                      class="wrap-break-word text-sm text-surface-600 dark:text-surface-400"
                    >
                      Cykl: {{ candidate.series
                      }}<template v-if="candidate.bookInSeriesNo">, tom {{ candidate.bookInSeriesNo }}</template>
                    </span>
                    <span class="flex flex-wrap items-center gap-2 text-xs text-surface-600 dark:text-surface-400">
                      <span>Źródło: {{ getBookSourceLabel(candidate.source) }}</span>
                      <span
                        v-if="bestMatchIndex === index"
                        class="inline-flex items-center gap-1 rounded-md bg-primary px-2 py-0.5 font-medium text-primary-contrast"
                      >
                        <i class="pi pi-star-fill text-[10px]" aria-hidden="true" />
                        Najlepsze dopasowanie
                      </span>
                    </span>
                  </span>
                  <i
                    class="pi mt-1 shrink-0"
                    :class="
                      selectedIndex === index
                        ? 'pi-check-circle text-primary'
                        : 'pi-circle text-surface-400 dark:text-surface-500'
                    "
                    aria-hidden="true"
                  />
                </button>
              </li>
            </ul>
            <div class="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-end">
              <p
                v-if="importLoading && selectedCandidate?.source === 'bookbeat'"
                class="text-sm text-surface-600 dark:text-surface-400"
              >
                Pobieranie z BookBeat trwa dłużej (nawet do 90 s).
              </p>
              <Button
                :label="confirmLabel"
                icon="pi pi-download"
                :loading="importLoading"
                :disabled="selectedCandidate === null || busy"
                @click="confirmCandidate"
              />
            </div>
          </div>
        </template>

        <!-- CYKL -->
        <template v-else>
          <SeriesAnswerView
            v-if="response.series"
            :intent="response.intent"
            :answer="response.series"
            :busy="busy"
            :importing-url="importingUrl"
            @ask="ask"
            @import-url="emit('importUrl', $event)"
            @open-book="emit('openBook', $event)"
          />
          <p v-else role="status" class="text-sm text-surface-700 dark:text-surface-200">
            Nie udało się odczytać odpowiedzi dla cyklu. Spróbuj ponownie.
          </p>
        </template>
      </div>
    </div>
  </component>
</template>
