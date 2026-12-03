<script setup lang="ts">
  import { reactive, ref, type PropType } from 'vue';
  import { ptAutoCompleteInField, ptFieldInputText, ptTextareaField } from '@/config/formFieldPt';
  import type { Author, Book, Category, Series } from '@/features/library/shelf/types';
  import noCover from '@/assets/images/no_cover.jpg';

  /**
   * Pola książki w katalogu (formularz `BookView`, okno `NewBookDialog`): okładka z adresem po lewej,
   * tytuł / autorzy / cykl i tom / kategorie / opis po prawej (telefon: jedna kolumna).
   * Z `showAddButtons` lista podpowiedzi ma na końcu „＋ Dodaj … „<wpisany tekst>”” - rodzic dostaje ten tekst.
   */
  const book = defineModel<Book>('book', { required: true });
  const selectedAuthors = defineModel<Author[]>('selectedAuthors', { default: () => [] });
  const selectedSeries = defineModel<Series | null>('selectedSeries', { default: null });
  const selectedCategories = defineModel<Category[]>('selectedCategories', { default: () => [] });

  const props = defineProps({
    filteredAuthors: {
      type: Array as PropType<Author[]>,
      default: () => [],
    },
    filteredSeries: {
      type: Array as PropType<Series[]>,
      default: () => [],
    },
    filteredCategories: {
      type: Array as PropType<Category[]>,
      default: () => [],
    },
    showErrorTitle: {
      type: Boolean,
      default: false,
    },
    showErrorAuthor: {
      type: Boolean,
      default: false,
    },
    showErrorCategory: {
      type: Boolean,
      default: false,
    },
    showErrorCover: {
      type: Boolean,
      default: false,
    },
    loadingAuthors: {
      type: Boolean,
      default: false,
    },
    loadingSeries: {
      type: Boolean,
      default: false,
    },
    loadingCategories: {
      type: Boolean,
      default: false,
    },
    showAddButtons: {
      type: Boolean,
      default: true,
    },
    idPrefix: {
      type: String,
      default: 'book',
    },
  });

  const emit = defineEmits<{
    searchAuthor: [event: { query: string }];
    searchSeries: [event: { query: string }];
    searchCategory: [event: { query: string }];
    /** Tekst wpisany w pole (może być pusty) - do wstępnego wypełnienia okna „Dodaj”. */
    addAuthor: [text: string];
    addSeries: [text: string];
    addCategory: [text: string];
  }>();

  type Kind = 'author' | 'series' | 'category';
  const queries = reactive<Record<Kind, string>>({ author: '', series: '', category: '' });

  function complete(kind: Kind, event: { query: string }) {
    queries[kind] = event.query;
    if (kind === 'author') emit('searchAuthor', event);
    else if (kind === 'series') emit('searchSeries', event);
    else emit('searchCategory', event);
  }

  const authorAc = ref();
  const seriesAc = ref();
  const categoryAc = ref();
  const refs: Record<Kind, typeof authorAc> = { author: authorAc, series: seriesAc, category: categoryAc };

  const authorLabel = (author: Author) => `${author.firstName} ${author.lastName}`.trim();

  /** „＋ Dodaj …” tylko, gdy wpisano tekst i nie ma identycznej pozycji na liście. */
  function canAdd(kind: Kind): boolean {
    const query = queries[kind].trim().toLowerCase();
    if (!props.showAddButtons || !query) return false;
    if (kind === 'author') return !props.filteredAuthors.some(a => authorLabel(a).toLowerCase() === query);
    if (kind === 'series') return !props.filteredSeries.some(s => s.title.toLowerCase() === query);
    return !props.filteredCategories.some(c => c.name.toLowerCase() === query);
  }

  function add(kind: Kind) {
    const text = queries[kind].trim();
    const autocomplete = refs[kind].value;
    autocomplete?.hide?.();
    // Wpisany tekst nie jest wartością pola (force-selection) - czyścimy, wartość przyjdzie z okna „Dodaj”.
    const input = (autocomplete?.$el as HTMLElement | undefined)?.querySelector('input');
    if (input) input.value = '';
    queries[kind] = '';
    if (kind === 'author') emit('addAuthor', text);
    else if (kind === 'series') emit('addSeries', text);
    else emit('addCategory', text);
  }

  const ADD_LABELS: Record<Kind, string> = { author: 'autora', series: 'cykl', category: 'kategorię' };

  const fieldBoxClass =
    'flex min-h-11 min-w-0 overflow-hidden rounded-lg border border-surface-300 bg-surface-0 transition-colors focus-within:border-primary dark:border-surface-600 dark:bg-surface-950';
  const errorClass = 'border-red-500! dark:border-red-400!';
  const labelClass = 'text-sm font-semibold text-surface-800 dark:text-surface-100';
  const addOptionClass =
    'flex w-full items-center gap-2 border-t border-surface-200 px-3 py-2.5 text-left text-sm font-semibold text-primary hover:bg-surface-100 dark:border-surface-700 dark:hover:bg-surface-800';
</script>

<template>
  <div class="grid grid-cols-1 gap-5 md:grid-cols-[13rem_minmax(0,1fr)] md:gap-8 lg:grid-cols-[16.25rem_minmax(0,1fr)]">
    <!-- OKŁADKA -->
    <div class="flex items-start gap-3 md:flex-col md:gap-2.5">
      <img
        :src="book.cover || noCover"
        :alt="book.cover ? 'Okładka książki' : 'Brak okładki'"
        class="h-27 w-18 shrink-0 rounded-lg border border-surface-200 object-cover md:aspect-[2/3] md:h-auto md:w-full dark:border-surface-700"
      />
      <div class="flex min-w-0 flex-1 flex-col gap-1.5 md:w-full">
        <label :class="labelClass" :for="`${idPrefix}-cover`">Adres okładki</label>
        <InputText
          :id="`${idPrefix}-cover`"
          v-model="book.cover"
          placeholder="https://…"
          :pt="ptFieldInputText"
          :class="{ [errorClass]: showErrorCover }"
        />
        <small class="text-xs text-surface-500 dark:text-surface-400">
          Po zapisie okładka zostanie skopiowana do biblioteki.
        </small>
        <small v-if="showErrorCover" class="text-sm text-red-600 dark:text-red-400">Pole jest wymagane.</small>
      </div>
    </div>

    <!-- POLA -->
    <div class="flex min-w-0 flex-col gap-5">
      <div class="flex flex-col gap-1.5">
        <label :class="labelClass" :for="`${idPrefix}-title`">Tytuł <span class="text-primary">*</span></label>
        <InputText
          :id="`${idPrefix}-title`"
          v-model="book.title"
          maxlength="50"
          :pt="ptFieldInputText"
          :class="{ [errorClass]: showErrorTitle }"
        />
        <small v-if="showErrorTitle" class="text-sm text-red-600 dark:text-red-400">Pole jest wymagane.</small>
      </div>

      <div class="flex flex-col gap-1.5">
        <label :class="labelClass" :for="`${idPrefix}-author`">Autorzy <span class="text-primary">*</span></label>
        <div :class="[fieldBoxClass, { [errorClass]: showErrorAuthor }]">
          <AutoComplete
            ref="authorAc"
            v-model="selectedAuthors"
            :input-id="`${idPrefix}-author`"
            dropdown
            multiple
            force-selection
            :suggestions="filteredAuthors"
            :option-label="authorLabel"
            :loading="loadingAuthors"
            show-empty-message
            empty-search-message="Brak takiego autora"
            :pt="ptAutoCompleteInField"
            class="min-w-0 flex-1"
            @complete="complete('author', $event)"
          >
            <template #footer>
              <button v-if="canAdd('author')" type="button" :class="addOptionClass" @click="add('author')">
                <i class="pi pi-plus text-xs" aria-hidden="true" />
                Dodaj {{ ADD_LABELS.author }} „{{ queries.author.trim() }}”
              </button>
            </template>
          </AutoComplete>
        </div>
        <small v-if="showErrorAuthor" class="text-sm text-red-600 dark:text-red-400">Pole jest wymagane.</small>
      </div>

      <div class="grid grid-cols-[minmax(0,1fr)_5rem] gap-3 sm:grid-cols-[minmax(0,1fr)_7rem]">
        <div class="flex min-w-0 flex-col gap-1.5">
          <label :class="labelClass" :for="`${idPrefix}-series`">Cykl</label>
          <div :class="fieldBoxClass">
            <AutoComplete
              ref="seriesAc"
              v-model="selectedSeries"
              :input-id="`${idPrefix}-series`"
              dropdown
              force-selection
              :suggestions="filteredSeries"
              option-label="title"
              :loading="loadingSeries"
              show-empty-message
              empty-search-message="Brak takiego cyklu"
              :pt="ptAutoCompleteInField"
              class="min-w-0 flex-1"
              @complete="complete('series', $event)"
            >
              <template #footer>
                <button v-if="canAdd('series')" type="button" :class="addOptionClass" @click="add('series')">
                  <i class="pi pi-plus text-xs" aria-hidden="true" />
                  Dodaj {{ ADD_LABELS.series }} „{{ queries.series.trim() }}”
                </button>
              </template>
            </AutoComplete>
          </div>
        </div>
        <div class="flex flex-col gap-1.5">
          <label :class="labelClass" :for="`${idPrefix}-series-no`">Tom</label>
          <InputText
            :id="`${idPrefix}-series-no`"
            v-model="book.bookInSeriesNo"
            maxlength="5"
            inputmode="decimal"
            :pt="ptFieldInputText"
          />
        </div>
      </div>

      <div class="flex flex-col gap-1.5">
        <label :class="labelClass" :for="`${idPrefix}-category`">Kategorie <span class="text-primary">*</span></label>
        <div :class="[fieldBoxClass, { [errorClass]: showErrorCategory }]">
          <AutoComplete
            ref="categoryAc"
            v-model="selectedCategories"
            :input-id="`${idPrefix}-category`"
            dropdown
            multiple
            force-selection
            :suggestions="filteredCategories"
            option-label="name"
            :loading="loadingCategories"
            show-empty-message
            empty-search-message="Brak takiej kategorii"
            :pt="ptAutoCompleteInField"
            class="min-w-0 flex-1"
            @complete="complete('category', $event)"
          >
            <template #footer>
              <button v-if="canAdd('category')" type="button" :class="addOptionClass" @click="add('category')">
                <i class="pi pi-plus text-xs" aria-hidden="true" />
                Dodaj {{ ADD_LABELS.category }} „{{ queries.category.trim() }}”
              </button>
            </template>
          </AutoComplete>
        </div>
        <small v-if="showErrorCategory" class="text-sm text-red-600 dark:text-red-400">Pole jest wymagane.</small>
      </div>

      <div class="flex flex-col gap-1.5">
        <label :class="labelClass" :for="`${idPrefix}-description`">Opis</label>
        <Textarea
          :id="`${idPrefix}-description`"
          v-model="book.description"
          fluid
          rows="6"
          auto-resize
          :pt="ptTextareaField"
        />
      </div>
    </div>
  </div>
</template>
