<script setup lang="ts">
  import { computed, nextTick, onMounted, ref, useId, watch, type ComponentPublicInstance } from 'vue';
  import OfficeIconButton from '@/components/OfficeIconButton.vue';
  import FormSectionCard from '@/components/FormSectionCard.vue';
  import SeriesAnswerView from '@/features/library/catalog/SeriesAnswerView.vue';
  import { ptFieldInputTextInField } from '@/config/formFieldPt';
  import { CameraIcon, ChatBubbleLeftRightIcon, MicrophoneIcon } from '@heroicons/vue/24/outline';
  import { useSpeechRecognition } from '@/composables/useSpeechRecognition';
  import { TranslationService } from '@/service/TranslationService';
  import { UtilsService } from '@/service/UtilsService';
  import {
    BOOK_QUERY_INTENT_LABELS,
    BOOK_SEARCH_EXAMPLES,
    BOOK_SEARCH_MAX_LENGTH,
    buildFindBookSentence,
    getBookSourceLabel,
  } from '@/features/library/catalog/bookSearchMessages';
  import type { BookSearchResult, BookTextSearchResponse } from '@/features/library/catalog/types';
  import type { BookImageSearchState } from '@/features/library/catalog/useBookTextSearch';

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
      /** Wyszukiwanie po zdjęciu okładki (przycisk aparatu); null/brak = wyłączone. */
      image?: BookImageSearchState | null;
      /**
       * Co zrobić po zamontowaniu: `focus` - kursor w polu (`autofocus`, okno dialogowe ustawia go po otwarciu),
       * `voice` - od razu dyktowanie (skrót mikrofonu na tablicy). null = nic.
       */
      autostart?: 'focus' | 'voice' | null;
      /**
       * Formularz książki: wklejony adres strony (http…, www…) zamiast wyszukiwania zdaniem importuje książkę
       * (`importLink`), pod polem jest wtedy opcja „Odczytaj przez AI”.
       */
      urlImport?: boolean;
      /** Ostatnie pytania (najnowsze pierwsze) - pokazywane przy pustym polu, przed wyszukaniem. */
      recent?: string[];
      /**
       * Która część panelu: `input` - samo pole (wynik pokazuje rodzic), `results` - same wyniki
       * (np. odpowiedź na własne pytanie w oknie asystenta cyklu), `all` - całość.
       */
      part?: 'all' | 'input' | 'results';
    }>(),
    {
      examples: () => BOOK_SEARCH_EXAMPLES,
      placeholder: 'Np. znajdź następną książkę z cyklu Bezimienny',
      compact: false,
      confirmLabel: 'Wypełnij formularz wybraną książką',
      image: null,
      autostart: null,
      urlImport: false,
      recent: () => [],
      part: 'all',
    }
  );

  // Panel może wystąpić kilka razy na stronie (np. w oknie dialogowym) - unikalne id dla etykiet ARIA.
  const uid = useId();
  const inputId = `book-text-search-input-${uid}`;
  const hintId = `book-text-search-hint-${uid}`;

  const emit = defineEmits<{
    search: [text: string];
    importUrl: [url: string];
    searchImage: [file: File];
    /** Tylko z `urlImport`: import książki z adresu; `ai` = odczyt strony przez model AI. */
    importLink: [url: string, ai: boolean];
    /** Książka jest już w katalogu (kandydat z `bookId` albo tom cyklu) - pokaż jej kartę zamiast importu. */
    showBook: [bookId: number];
    clearRecent: [];
  }>();

  const busy = computed(() => props.loading || props.importLoading);
  const trimmedText = computed(() => text.value.trim());
  /** Adres strony książki (tylko z `urlImport`): zamiast zdania idzie import. */
  const linkUrl = computed<string | null>(() => {
    if (!props.urlImport) return null;
    const value = trimmedText.value;
    if (!/^(https?:\/\/|www\.)\S+$/i.test(value)) return null;
    return value.toLowerCase().startsWith('www.') ? `https://${value}` : value;
  });
  const isTooLong = computed(() => !linkUrl.value && text.value.length > BOOK_SEARCH_MAX_LENGTH);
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
    if (linkUrl.value) {
      emit('importLink', linkUrl.value, false);
      return;
    }
    emit('search', trimmedText.value);
  }

  function importWithAi() {
    if (busy.value || !linkUrl.value) return;
    emit('importLink', linkUrl.value, true);
  }

  /** Ponowienie pytania gotowym zdaniem (wybór cyklu przy niejednoznaczności, „pokaż wszystkie”). */
  function ask(sentence: string) {
    if (busy.value) return;
    // Zdanie idzie wprost do emit: model sterowany przez rodzica odświeży `text` dopiero po jego renderze.
    text.value = sentence;
    showEmptyError.value = false;
    emit('search', sentence);
  }

  function clearText() {
    text.value = '';
    focusInput();
  }

  // Pole z ikonami w środku: puste → mikrofon + aparat; z tekstem → wyczyść + wyślij (Enter / „Szukaj” na klawiaturze też).
  const hasText = computed(() => text.value.length > 0);
  const showMic = computed(() => isSpeechSupported && (!hasText.value || isListening.value));
  const showCamera = computed(() => !!props.image && !hasText.value && !isListening.value);
  const showTextActions = computed(() => hasText.value && !isListening.value);
  /** Licznik znaków dopiero przy zbliżaniu się do limitu. */
  const showCounter = computed(() => text.value.length > BOOK_SEARCH_MAX_LENGTH - 100);

  onMounted(() => {
    if (props.autostart === 'voice' && isSpeechSupported) toggleListening();
  });

  /** Najwyżej 3 przykłady - więcej tylko zasłaniało wyniki. */
  const visibleExamples = computed(() => props.examples.slice(0, 3));
  /** W oknie (compact) podpowiedzi i ostatnie pytania tylko przed wyszukaniem - potem miejsce dla wyników. */
  const showStartHelp = computed(() => !props.compact || (!props.response && !props.loading));
  const showRecent = computed(() => props.compact && showStartHelp.value && props.recent.length > 0 && !hasText.value);

  function useExample(example: string) {
    text.value = example;
    showEmptyError.value = false;
    focusInput();
  }

  watch(text, value => {
    if (value.trim().length > 0) showEmptyError.value = false;
    dropMessage.value = null;
  });

  //
  // ZDJĘCIE OKŁADKI
  //
  const IMAGE_HINT =
    'Zrób zdjęcie okładki jednej książki, wybierz je z galerii, wklej obraz (Ctrl+V) albo przeciągnij go tutaj.';
  const fileInputRef = ref<HTMLInputElement | null>(null);

  /** Komunikat pod polem, gdy przeciągnięto coś, z czego nie da się wziąć obrazu. */
  const dropMessage = ref<string | null>(null);

  function findImageFile(files: FileList | undefined | null): File | undefined {
    return Array.from(files ?? []).find(item => item.type.startsWith('image/'));
  }

  /** Wspólne wejście aparatu / galerii, wklejenia i przeciągnięcia: jedno zdjęcie = jedno żądanie. */
  function submitImage(file: File) {
    if (busy.value) return;
    if (isListening.value) stopListening();
    dropMessage.value = null;
    emit('searchImage', file);
  }

  function pickImage() {
    if (busy.value) return;
    if (isListening.value) stopListening();
    fileInputRef.value?.click();
  }

  /** Wartość inputu czyszczona, żeby dało się wybrać to samo zdjęcie ponownie. */
  function onImageSelected(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (file) submitImage(file);
  }

  //
  // PRZECIĄGANIE
  //
  const isDragOver = ref(false);
  /** dragenter/dragleave przychodzą też z elementów potomnych - licznik zamiast pojedynczej flagi. */
  let dragDepth = 0;

  /** Plik albo obrazek/link z innej strony (tekst przeciągany wewnątrz pola zostawiamy przeglądarce). */
  function isImageDrag(event: DragEvent): boolean {
    const types = Array.from(event.dataTransfer?.types ?? []);
    return types.includes('Files') || types.includes('text/uri-list');
  }

  function onDragEnter(event: DragEvent) {
    if (!props.image || !isImageDrag(event)) return;
    event.preventDefault();
    dragDepth++;
    isDragOver.value = true;
  }

  function onDragOver(event: DragEvent) {
    if (!props.image || !isImageDrag(event)) return;
    event.preventDefault();
    if (event.dataTransfer) event.dataTransfer.dropEffect = busy.value ? 'none' : 'copy';
  }

  function onDragLeave() {
    if (!isDragOver.value) return;
    dragDepth = Math.max(0, dragDepth - 1);
    if (dragDepth === 0) isDragOver.value = false;
  }

  /**
   * Plik obrazu (z dysku, czasem też z innej strony) idzie jak zdjęcie z aparatu. Obrazek przeciągnięty
   * ze strony bywa tylko adresem - nie pobieramy go (CORS), tylko podpowiadamy „Kopiuj grafikę” + Ctrl+V.
   * Zwykły link / tekst bez obrazka trafia do pola domyślnym zachowaniem przeglądarki.
   */
  function onDrop(event: DragEvent) {
    if (!props.image || !isImageDrag(event)) return;
    dragDepth = 0;
    isDragOver.value = false;
    const file = findImageFile(event.dataTransfer?.files);
    if (file) {
      event.preventDefault();
      submitImage(file);
      return;
    }
    if (/<img[\s>]/i.test(event.dataTransfer?.getData('text/html') ?? '')) {
      event.preventDefault();
      dropMessage.value =
        'Przeglądarka przekazała tylko adres obrazka, a nie sam obraz. Kliknij okładkę prawym przyciskiem, wybierz „Kopiuj grafikę” i wklej ją tutaj (Ctrl+V).';
    }
  }

  /**
   * Wklejenie obrazu (Ctrl+V) w panelu - np. okładka skopiowana ze strony przez „Kopiuj grafikę”.
   * Zwykły tekst wkleja się normalnie; obraz idzie tą samą drogą co zdjęcie z aparatu.
   */
  function onPaste(event: ClipboardEvent) {
    if (!props.image) return;
    const file = findImageFile(event.clipboardData?.files);
    if (!file) return;
    event.preventDefault();
    submitImage(file);
  }

  const fromImage = computed(() => !!props.image?.responseFromImage);

  /** Odczytany tytuł/autor jako zdanie w polu tekstowym - użytkownik poprawia i sam wysyła. */
  function correctAsText() {
    const query = props.response?.query;
    if (!query?.title) return;
    text.value = buildFindBookSentence(query.title, query.author);
    showEmptyError.value = false;
    focusInput();
  }

  //
  // ZROZUMIAŁEM...
  //
  const resultCount = computed(() => {
    const count = props.response?.candidates.length ?? 0;
    return `${count} ${UtilsService.pluralPl(count, 'wynik', 'wyniki', 'wyników')}`;
  });

  const understood = computed<{ label: string; value: string }[]>(() => {
    const response = props.response;
    if (!response) return [];
    const { title, author, series, editionType, ownershipStatus } = response.query;
    const rows: { label: string; value: string | null }[] = [
      // Ze zdjęcia intencja jest zawsze FIND_BOOK - nie ma czego pokazywać.
      { label: 'Intencja', value: fromImage.value ? null : BOOK_QUERY_INTENT_LABELS[response.intent] },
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

  const findBookEmptyMessage = computed(() => {
    const noTitle = props.response?.query.title === null;
    if (fromImage.value) {
      return noTitle
        ? 'Nie udało się odczytać tytułu ze zdjęcia. Spróbuj zrobić zdjęcie bliżej i bez odblasków albo wpisz tytuł.'
        : 'Nic nie znaleziono dla odczytanego tytułu. Popraw tytuł lub autora i wyszukaj tekstem.';
    }
    // Sam autor (bez tytułu): backend szuka jego książek (`searchBooksByAuthor`).
    const author = props.response?.query.author;
    if (noTitle && author) {
      return `Nie znalazłem książek autora ${author}. Sprawdź pisownię nazwiska albo podaj tytuł.`;
    }
    return noTitle
      ? 'Nie rozpoznałem tytułu książki. Podaj go wyraźniej, np. »znajdź mi książkę Rodzinny interes autora Chmielarz«.'
      : 'Nic nie znaleziono. Popraw tytuł lub autora i spróbuj ponownie.';
  });

  /** Wybrany kandydat jest już w katalogu - przycisk otwiera jego kartę zamiast importu. */
  const selectedBookId = computed(() => selectedCandidate.value?.bookId ?? null);

  const selectedSummary = computed(() => {
    const candidate = selectedCandidate.value;
    if (!candidate) return '';
    if (candidate.series) {
      const volume = candidate.bookInSeriesNo ? `tom ${candidate.bookInSeriesNo} cyklu` : 'cykl';
      return `${candidate.title} · ${volume} ${candidate.series}`;
    }
    return candidate.authors ? `${candidate.title} · ${candidate.authors}` : candidate.title;
  });

  function confirmCandidate() {
    if (!selectedCandidate.value || busy.value) return;
    if (selectedBookId.value !== null) emit('showBook', selectedBookId.value);
    else emit('importUrl', selectedCandidate.value.url);
  }
</script>

<template>
  <component
    :is="compact ? 'div' : FormSectionCard"
    v-bind="
      compact
        ? {}
        : {
            title: urlImport ? 'Znajdź i uzupełnij automatycznie' : 'Wyszukiwanie zdaniem',
            icon: ChatBubbleLeftRightIcon,
            description: urlImport
              ? 'Wklej adres strony książki (np. lubimyczytac.pl), wpisz albo podyktuj tytuł i autora, albo zrób zdjęcie okładki.'
              : image
                ? 'Wpisz, podyktuj albo zrób zdjęcie okładki: książkę po tytule i autorze albo tomy cyklu.'
                : 'Wpisz albo podyktuj, czego szukasz: książkę po tytule i autorze albo tomy cyklu.',
            class: 'mb-6',
          }
    "
  >
    <div
      v-if="part !== 'results'"
      class="relative flex flex-col gap-2"
      @paste="onPaste"
      @dragenter="onDragEnter"
      @dragover="onDragOver"
      @dragleave="onDragLeave"
      @drop="onDrop"
    >
      <!-- Podświetlenie strefy upuszczania; pointer-events-none, żeby nie generowało własnych dragleave. -->
      <div
        v-if="isDragOver"
        class="pointer-events-none absolute -inset-2 z-10 flex items-center justify-center gap-2 rounded-lg border-2 border-dashed border-primary bg-surface-0/90 text-sm font-medium text-primary dark:bg-surface-950/90"
        aria-hidden="true"
      >
        <CameraIcon class="h-5 w-5" />
        {{ busy ? 'Poczekaj na zakończenie wyszukiwania…' : 'Upuść zdjęcie okładki' }}
      </div>
      <label
        class="sr-only text-sm text-surface-600 dark:text-surface-400"
        :class="{ 'md:not-sr-only': !compact }"
        :for="inputId"
        >Zapytanie</label
      >
      <div
        class="flex min-w-0 items-center overflow-hidden rounded-lg border border-surface-300 bg-surface-0 pr-1 transition-colors focus-within:border-primary dark:border-surface-600 dark:bg-surface-950"
        :class="{ 'border-red-500 dark:border-red-400': showEmptyError || isTooLong }"
      >
        <InputText
          :id="inputId"
          ref="inputRef"
          v-model="text"
          :placeholder="placeholder"
          autocomplete="off"
          enterkeyhint="search"
          :autofocus="autostart === 'focus'"
          :disabled="busy"
          :readonly="isListening"
          :invalid="showEmptyError || isTooLong"
          :aria-describedby="hintId"
          :pt="ptFieldInputTextInField"
          class="min-w-0 flex-1"
          @keydown.enter.prevent="submit"
        />
        <OfficeIconButton
          v-if="showMic"
          class="h-10 w-10 shrink-0 p-0 text-primary"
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
        <template v-if="image">
          <!-- Bez `capture`: Android pokazuje wybór aparat / zdjęcia / pliki zamiast od razu aparatu. -->
          <input
            ref="fileInputRef"
            type="file"
            accept="image/*"
            class="hidden"
            tabindex="-1"
            aria-hidden="true"
            @change="onImageSelected"
          />
          <OfficeIconButton
            v-if="showCamera"
            class="h-10 w-10 shrink-0 p-0 text-primary"
            :title="`Zdjęcie okładki. ${IMAGE_HINT}`"
            aria-label="Wyszukaj po zdjęciu okładki"
            :loading="image.loading"
            :btn-disabled="busy"
            @click="pickImage"
          >
            <template #icon>
              <CameraIcon aria-hidden="true" />
            </template>
          </OfficeIconButton>
        </template>
        <template v-if="showTextActions">
          <OfficeIconButton
            title="Wyczyść"
            aria-label="Wyczyść zapytanie"
            icon="pi pi-times"
            class="h-10 w-10 shrink-0 p-0 text-surface-600 dark:text-surface-400"
            :btn-disabled="busy"
            @click="clearText"
          />
          <OfficeIconButton
            :title="linkUrl ? 'Importuj z adresu' : 'Szukaj'"
            :aria-label="linkUrl ? 'Importuj z adresu' : 'Szukaj'"
            icon="pi pi-send"
            class="h-10 w-10 shrink-0 p-0 text-primary"
            :loading="loading"
            :btn-disabled="busy || isTooLong"
            @click="submit"
          />
        </template>
      </div>

      <div :id="hintId" class="flex items-start justify-between gap-3 text-sm">
        <div class="min-w-0">
          <p v-if="showEmptyError" class="text-red-600 dark:text-red-400">Wpisz albo podyktuj zapytanie.</p>
          <p v-else-if="isTooLong" class="text-red-600 dark:text-red-400">
            Zapytanie może mieć najwyżej {{ BOOK_SEARCH_MAX_LENGTH }} znaków.
          </p>
          <!-- Notka o prywatności tylko podczas dyktowania (poza tym w podpowiedzi mikrofonu). -->
          <p v-else-if="isListening" class="text-surface-600 dark:text-surface-400">
            {{ SPEECH_PRIVACY_NOTE }}
          </p>
          <!-- Wklejanie / przeciąganie dotyczy komputera; w oknach wystarczy podpowiedź przycisku aparatu. -->
          <p
            v-if="image && !compact && !showEmptyError && !isTooLong && !isListening"
            class="hidden text-surface-600 md:block dark:text-surface-400"
          >
            Zdjęcie okładki możesz też wkleić (Ctrl+V) albo przeciągnąć tutaj.
          </p>
          <p v-if="dropMessage" role="alert" class="text-red-600 dark:text-red-400">{{ dropMessage }}</p>
          <p v-if="linkUrl" class="flex flex-wrap items-center gap-x-2 text-surface-700 dark:text-surface-200">
            <span>Enter – import z tego adresu.</span>
            <button
              type="button"
              class="font-semibold text-primary hover:underline disabled:opacity-50"
              :disabled="busy"
              @click="importWithAi"
            >
              Strona się nie wczytuje? Odczytaj ją przez AI
            </button>
          </p>
        </div>
        <span
          v-if="showCounter"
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

      <!-- Okno: ostatnie pytania (z przeglądarki) - dotknięcie wpisuje pytanie do pola. -->
      <section v-if="showRecent" class="mt-2 flex flex-col gap-1" aria-labelledby="recent-asks-heading">
        <div class="flex items-center justify-between">
          <h3
            id="recent-asks-heading"
            class="text-xs font-bold uppercase tracking-wide text-surface-500 dark:text-surface-400"
          >
            Ostatnie pytania
          </h3>
          <button type="button" class="text-xs font-semibold text-primary hover:underline" @click="emit('clearRecent')">
            Wyczyść
          </button>
        </div>
        <ul class="flex flex-col">
          <li v-for="question in recent" :key="question">
            <button
              type="button"
              class="flex min-h-11 w-full items-center gap-3 rounded-lg px-2 text-left text-sm text-surface-800 transition-colors hover:bg-surface-100 disabled:opacity-60 dark:text-surface-100 dark:hover:bg-surface-800"
              :disabled="busy"
              @click="useExample(question)"
            >
              <i class="pi pi-history text-surface-500 dark:text-surface-400" aria-hidden="true" />
              <span class="min-w-0 flex-1 truncate">{{ question }}</span>
            </button>
          </li>
        </ul>
      </section>

      <!-- Przykłady: w oknie na telefonie pełne wiersze, poza tym zawijane pigułki. -->
      <section v-if="showStartHelp && visibleExamples.length > 0" class="mt-1 flex flex-col gap-1">
        <h3 v-if="showRecent" class="text-xs font-bold uppercase tracking-wide text-surface-500 dark:text-surface-400">
          Podpowiedzi
        </h3>
        <div
          class="flex gap-2"
          :class="
            compact
              ? 'max-md:flex-col md:flex-wrap'
              : '-mx-1 overflow-x-auto px-1 pb-1 md:mx-0 md:flex-wrap md:overflow-visible md:px-0 md:pb-0'
          "
          role="group"
          aria-label="Przykłady zapytań"
        >
          <button
            v-for="example in visibleExamples"
            :key="example"
            type="button"
            class="rounded-full border border-surface-300 bg-surface-0 px-3 py-1.5 text-left text-sm text-surface-700 transition-colors hover:border-primary hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-60 md:py-1 dark:border-surface-600 dark:bg-surface-950 dark:text-surface-200"
            :class="
              compact
                ? 'max-md:min-h-11 max-md:rounded-lg max-md:px-3'
                : 'shrink-0 whitespace-nowrap md:shrink md:whitespace-normal'
            "
            :disabled="busy"
            @click="useExample(example)"
          >
            {{ example }}
          </button>
        </div>
      </section>
    </div>

    <div v-if="part !== 'input'" aria-live="polite" :aria-busy="loading">
      <div v-if="loading" class="mt-4 flex items-center gap-3 text-sm text-surface-600 dark:text-surface-400">
        <img
          v-if="image?.loading && image.previewUrl"
          :src="image.previewUrl"
          alt="Analizowane zdjęcie okładki"
          class="h-20 w-14 shrink-0 rounded-sm object-cover"
        />
        <i class="pi pi-spin pi-spinner" aria-hidden="true" />
        {{
          image?.loading
            ? 'Analizuję zdjęcie… To może potrwać kilka sekund.'
            : 'Szukam… To może potrwać kilkanaście sekund.'
        }}
      </div>

      <div v-else-if="response" class="mt-4 flex flex-col gap-4">
        <!-- ZROZUMIAŁEM: jedna linia etykiet; liczba wyników po prawej -->
        <div class="flex flex-wrap items-center gap-x-3 gap-y-2">
          <img
            v-if="fromImage && image?.previewUrl"
            :src="image.previewUrl"
            alt="Przeanalizowane zdjęcie okładki"
            class="h-14 w-10 shrink-0 rounded-sm object-cover"
          />
          <span class="text-sm text-surface-600 dark:text-surface-400">
            {{ fromImage ? 'Odczytano ze zdjęcia:' : 'Zrozumiałem:' }}
          </span>
          <ul v-if="understood.length > 0" class="flex min-w-0 flex-wrap gap-1.5">
            <li
              v-for="row in understood"
              :key="row.label"
              class="wrap-break-word max-w-full rounded-full bg-surface-100 px-2.5 py-0.5 text-sm text-surface-900 dark:bg-surface-800 dark:text-surface-0"
              :title="row.label"
            >
              <span class="sr-only">{{ row.label }}: </span>{{ row.value }}
            </li>
          </ul>
          <span v-else class="text-sm text-surface-600 dark:text-surface-400">brak odczytanego tytułu i autora</span>
          <Button
            v-if="fromImage && response.query.title"
            label="Popraw i wyszukaj tekstem"
            icon="pi pi-pencil"
            size="small"
            text
            :disabled="busy"
            @click="correctAsText"
          />
          <span
            v-if="response.intent === 'FIND_BOOK' && response.candidates.length > 0"
            class="ml-auto text-sm text-surface-600 dark:text-surface-400"
          >
            {{ resultCount }}
          </span>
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
            <ul class="grid grid-cols-1 gap-2 md:grid-cols-2">
              <li v-for="(candidate, index) in response.candidates" :key="index" class="min-w-0">
                <button
                  type="button"
                  class="flex h-full w-full gap-3 rounded-lg border p-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-60"
                  :class="
                    selectedIndex === index
                      ? 'border-primary bg-primary-50 ring-1 ring-primary dark:bg-primary-950'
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
                    class="h-18 w-12 shrink-0 rounded-sm object-cover"
                  />
                  <span
                    v-else
                    class="flex h-18 w-12 shrink-0 items-center justify-center rounded-sm bg-surface-200 text-surface-500 dark:bg-surface-800 dark:text-surface-400"
                    aria-hidden="true"
                  >
                    <i class="pi pi-book" />
                  </span>
                  <span class="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span class="line-clamp-2 font-semibold leading-snug text-surface-900 dark:text-surface-0">
                      {{ candidate.title }}
                    </span>
                    <span class="truncate text-sm text-surface-600 dark:text-surface-400">
                      {{ candidate.authors }}
                    </span>
                    <span v-if="candidate.series" class="truncate text-sm text-surface-600 dark:text-surface-400">
                      {{ candidate.series
                      }}<template v-if="candidate.bookInSeriesNo"> · tom {{ candidate.bookInSeriesNo }}</template>
                    </span>
                    <span class="mt-auto flex flex-wrap items-center gap-1.5 pt-1 text-xs">
                      <span
                        v-if="candidate.bookId"
                        class="inline-flex items-center gap-1 rounded-full bg-green-100 px-2 py-0.5 font-semibold text-green-800 dark:bg-green-900/50 dark:text-green-200"
                      >
                        <i class="pi pi-check text-[10px]" aria-hidden="true" />
                        W bibliotece
                      </span>
                      <span
                        v-if="bestMatchIndex === index"
                        class="inline-flex items-center gap-1 rounded-full bg-primary px-2 py-0.5 font-semibold text-primary-contrast"
                      >
                        <i class="pi pi-star-fill text-[10px]" aria-hidden="true" />
                        Najlepsze
                      </span>
                      <span class="text-surface-500 dark:text-surface-400">
                        {{ getBookSourceLabel(candidate.source) }}
                      </span>
                    </span>
                  </span>
                </button>
              </li>
            </ul>
            <!-- Przyklejony pasek wyboru: w oknie przyklejony do dołu, w formularzu zwykły wiersz. -->
            <div
              class="flex flex-col gap-2 sm:flex-row sm:items-center"
              :class="
                compact
                  ? 'sticky bottom-0 z-10 -mx-1 border-t border-surface-200 bg-surface-0 px-1 py-3 dark:border-surface-700 dark:bg-surface-900'
                  : 'sm:justify-end'
              "
            >
              <p
                v-if="compact"
                class="min-w-0 flex-1 truncate text-sm text-surface-600 dark:text-surface-400"
                aria-live="polite"
              >
                <template v-if="selectedCandidate">
                  Wybrano:
                  <span class="font-semibold text-surface-900 dark:text-surface-0">{{ selectedSummary }}</span>
                </template>
                <template v-else>Wybierz książkę z listy.</template>
              </p>
              <p
                v-if="importLoading && selectedCandidate?.source === 'bookbeat'"
                class="text-sm text-surface-600 dark:text-surface-400"
              >
                Pobieranie z BookBeat trwa dłużej (nawet do 90 s).
              </p>
              <Button
                :label="selectedBookId !== null ? 'Otwórz kartę książki' : confirmLabel"
                :icon="selectedBookId !== null ? 'pi pi-book' : 'pi pi-download'"
                :loading="importLoading"
                :disabled="selectedCandidate === null || busy"
                class="max-sm:h-12"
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
            @open-book="emit('showBook', $event)"
          />
          <p v-else role="status" class="text-sm text-surface-700 dark:text-surface-200">
            Nie udało się odczytać odpowiedzi dla cyklu. Spróbuj ponownie.
          </p>
        </template>
      </div>
    </div>
  </component>
</template>
