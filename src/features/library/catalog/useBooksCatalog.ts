import { computed, ref, watch } from 'vue';
import type { BookPageParams } from '@/features/library/_shared/queryKeys';
import type { CatalogSearchContext } from '@/features/library/catalog/bookSearchMessages';

/**
 * Stan filtrów „Spisu książek” (wyszukiwanie, autor, kategorie, cykle, sortowanie, strona).
 * Trzymany na poziomie modułu - przetrwa przejście do formularza książki i powrót na listę.
 * Filtrowanie i sortowanie robi backend (`GET /book/page`), tu są tylko parametry.
 */

export type BooksSortKey = 'recent' | 'oldest' | 'title' | 'title-desc' | 'author' | 'series';

export const BOOKS_SORT_OPTIONS: {
  value: BooksSortKey;
  label: string;
  sort: string;
  direction: 'ASC' | 'DESC';
}[] = [
  { value: 'recent', label: 'Ostatnio dodane', sort: 'id', direction: 'DESC' },
  { value: 'oldest', label: 'Najdawniej dodane', sort: 'id', direction: 'ASC' },
  { value: 'title', label: 'Tytuł A–Z', sort: 'title', direction: 'ASC' },
  { value: 'title-desc', label: 'Tytuł Z–A', sort: 'title', direction: 'DESC' },
  { value: 'author', label: 'Autor A–Z', sort: 'authors', direction: 'ASC' },
  { value: 'series', label: 'Cykl A–Z', sort: 'series', direction: 'ASC' },
];

export const BOOKS_PAGE_SIZE_OPTIONS = [10, 20, 50];
/** Telefon doczytuje po tyle książek. */
export const BOOKS_INFINITE_PAGE_SIZE = 20;

/** Kolumny wiersza listy na komputerze (nagłówek i wiersze muszą mieć te same); kategoria dopiero od `lg`. */
export const BOOK_ROW_GRID =
  'grid items-center gap-4 grid-cols-[2.75rem_minmax(0,2fr)_minmax(0,1.2fr)_auto] lg:grid-cols-[2.75rem_minmax(0,2.4fr)_minmax(0,1.2fr)_minmax(0,1fr)_auto]';

const SEARCH_MIN_LENGTH = 3;
const DEBOUNCE_MS = 400;

const searchInput = ref('');
const authorInput = ref('');
const search = ref<string | null>(null);
const author = ref<string | null>(null);
const categories = ref<string[]>([]);
const series = ref<string[]>([]);
const sortKey = ref<BooksSortKey>('recent');
const page = ref(0);
const pageSize = ref(parseInt(localStorage.getItem('rowsPerPageBooks') || '20', 10) || 20);

function debounceInto(source: typeof searchInput, target: typeof search, minLength: number) {
  let timer: ReturnType<typeof setTimeout> | null = null;
  watch(source, value => {
    if (timer) clearTimeout(timer);
    const trimmed = value.trim();
    if (trimmed.length > 0 && trimmed.length < minLength) return;
    timer = setTimeout(() => (target.value = trimmed || null), DEBOUNCE_MS);
  });
}
debounceInto(searchInput, search, SEARCH_MIN_LENGTH);
debounceInto(authorInput, author, 2);

// Inne filtry = inna lista: wracamy na pierwszą stronę.
watch([search, author, categories, series, sortKey, pageSize], () => (page.value = 0), { deep: true });
watch(pageSize, size => localStorage.setItem('rowsPerPageBooks', String(size)));

export interface ActiveBookFilter {
  key: string;
  label: string;
  remove: () => void;
}

function clearSearch() {
  searchInput.value = '';
  search.value = null;
}

function clearAuthor() {
  authorInput.value = '';
  author.value = null;
}

export function useBooksCatalog() {
  const sortOption = computed(() => BOOKS_SORT_OPTIONS.find(option => option.value === sortKey.value)!);

  const baseParams = computed<Omit<BookPageParams, 'page' | 'size'>>(() => ({
    sort: sortOption.value.sort,
    direction: sortOption.value.direction,
    globalFilter: search.value,
    title: null,
    author: author.value,
    category: categories.value.length ? categories.value.join(',') : null,
    series: series.value.length ? series.value.join(',') : null,
  }));

  const pageParams = computed<BookPageParams>(() => ({ ...baseParams.value, page: page.value, size: pageSize.value }));
  const infiniteParams = computed<Omit<BookPageParams, 'page'>>(() => ({
    ...baseParams.value,
    size: BOOKS_INFINITE_PAGE_SIZE,
  }));

  const activeFilters = computed<ActiveBookFilter[]>(() => [
    ...(search.value ? [{ key: 'search', label: `„${search.value}”`, remove: clearSearch }] : []),
    ...(author.value ? [{ key: 'author', label: `Autor: ${author.value}`, remove: clearAuthor }] : []),
    ...categories.value.map(name => ({
      key: `category:${name}`,
      label: name,
      remove: () => (categories.value = categories.value.filter(item => item !== name)),
    })),
    ...series.value.map(title => ({
      key: `series:${title}`,
      label: `Cykl: ${title}`,
      remove: () => (series.value = series.value.filter(item => item !== title)),
    })),
  ]);
  /** Liczba na przycisku filtrów na telefonie - bez wyszukiwania, które widać w polu. */
  const sheetFilterCount = computed(
    () => (author.value ? 1 : 0) + categories.value.length + series.value.length + (sortKey.value !== 'recent' ? 1 : 0)
  );

  function clearAll() {
    clearSearch();
    clearAuthor();
    categories.value = [];
    series.value = [];
  }

  // Asystent AI przy pustej liście - tylko gdy szukano tekstem / autorem albo jednym cyklem.
  const searchContext = computed<CatalogSearchContext>(() => ({
    global: search.value,
    title: null,
    author: author.value,
    series: series.value.length ? series.value : null,
  }));
  const showAiSearch = computed(() => !!(search.value || author.value || series.value.length === 1));

  return {
    searchInput,
    authorInput,
    categories,
    series,
    sortKey,
    page,
    pageSize,
    pageParams,
    infiniteParams,
    activeFilters,
    sheetFilterCount,
    clearAll,
    searchContext,
    showAiSearch,
  };
}
