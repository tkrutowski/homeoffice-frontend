<script setup lang="ts">
  import { computed, ref } from 'vue';
  import { useRoute, useRouter } from 'vue-router';
  import type { PageState } from 'primevue/paginator';
  import TheMenuLibrary from '@/features/library/_shared/TheMenuLibrary.vue';
  import MainPageShell from '@/components/layout/MainPageShell.vue';
  import BookCatalogRow from '@/features/library/catalog/BookCatalogRow.vue';
  import BooksFilterBar from '@/features/library/catalog/BooksFilterBar.vue';
  import BooksFilterSheet from '@/features/library/catalog/BooksFilterSheet.vue';
  import BooksNotFoundSearch from '@/features/library/catalog/BooksNotFoundSearch.vue';
  import DeleteBookConfirm from '@/features/library/catalog/DeleteBookConfirm.vue';
  import ReadNowActions from '@/features/library/shelf/ReadNowActions.vue';
  import type { Book } from '@/features/library/catalog/types';
  import {
    useBooksInfiniteQuery,
    useBooksPageQuery,
    useCategoriesQuery,
  } from '@/features/library/catalog/queries/useBooksQueries';
  import { useSeriesListQuery } from '@/features/library/series/queries/useSeriesQueries';
  import { bookEditLocation } from '@/features/library/catalog/bookImportRoute';
  import { BOOK_ROW_GRID, BOOKS_PAGE_SIZE_OPTIONS, useBooksCatalog } from '@/features/library/catalog/useBooksCatalog';
  import { useMediaQuery } from '@/composables/useMediaQuery';
  import { UtilsService } from '@/service/UtilsService';

  /**
   * „Spis książek” - katalog. Filtrowanie, sortowanie i stronicowanie robi backend (`GET /book/page`).
   * Komputer: pasek filtrów + lista ze stronami. Telefon: wyszukiwanie + panel filtrów od dołu, lista doczytywana
   * przyciskiem „Pokaż więcej”. Kliknięcie książki otwiera kartę książki; status na półce przychodzi w `shelfStatus`.
   */
  const route = useRoute();
  const router = useRouter();
  const isWide = useMediaQuery('(min-width: 768px)');

  const catalog = useBooksCatalog();
  const { searchInput, page, pageSize, activeFilters, sheetFilterCount, clearAll, searchContext, showAiSearch } =
    catalog;

  // Komputer: jedna strona naraz.
  const pageQuery = useBooksPageQuery(catalog.pageParams, isWide);
  // Telefon: kolejne strony doklejane pod spodem.
  const infiniteQuery = useBooksInfiniteQuery(catalog.infiniteParams, () => !isWide.value);

  const books = computed<Book[]>(() =>
    isWide.value
      ? (pageQuery.data.value?.content ?? [])
      : (infiniteQuery.data.value?.pages.flatMap(result => result.content) ?? [])
  );
  const total = computed(() =>
    isWide.value ? (pageQuery.data.value?.totalElements ?? 0) : (infiniteQuery.data.value?.pages[0]?.totalElements ?? 0)
  );
  const loading = computed(() => (isWide.value ? pageQuery.isFetching.value : infiniteQuery.isFetching.value));
  const firstLoad = computed(() => (isWide.value ? pageQuery.isLoading.value : infiniteQuery.isLoading.value));
  const isError = computed(() => (isWide.value ? pageQuery.isError.value : infiniteQuery.isError.value));
  const totalLabel = computed(
    () => `${total.value} ${UtilsService.pluralPl(total.value, 'książka', 'książki', 'książek')}`
  );

  const { data: categoriesData } = useCategoriesQuery();
  const { data: seriesData } = useSeriesListQuery();
  const compareText = (a: string, b: string) => a.localeCompare(b, 'pl', { sensitivity: 'base' });
  const categoryOptions = computed(() => (categoriesData.value ?? []).map(c => c.name).sort(compareText));
  const seriesOptions = computed(() =>
    (seriesData.value ?? [])
      .map(s => s.title)
      .filter(title => !!title?.trim())
      .sort(compareText)
  );

  //
  // STRONY (komputer)
  //
  const first = computed(() => page.value * pageSize.value);
  function onPage(event: PageState) {
    pageSize.value = event.rows;
    page.value = event.page;
  }
  const rangeLabel = computed(() => {
    if (!total.value) return '';
    const from = first.value + 1;
    const to = Math.min(first.value + books.value.length, total.value);
    return `${from}–${to} z ${total.value}`;
  });

  //
  // AKCJE
  //
  const showFilters = ref(false);
  const actions = ref<InstanceType<typeof ReadNowActions> | null>(null);
  const deleteConfirm = ref<InstanceType<typeof DeleteBookConfirm> | null>(null);

  const addToShelf = (book: Book) => actions.value?.addToShelf(book.id);
  const editInCatalog = (book: Book) => void router.push(bookEditLocation(book.id, route.fullPath));
  const confirmDelete = (book: Book) => deleteConfirm.value?.ask(book);
</script>

<template>
  <ReadNowActions ref="actions" />
  <DeleteBookConfirm ref="deleteConfirm" />
  <BooksFilterSheet
    v-if="!isWide"
    v-model:visible="showFilters"
    :category-options="categoryOptions"
    :series-options="seriesOptions"
    :total="total"
    :loading="loading"
  />

  <MainPageShell>
    <template #top>
      <TheMenuLibrary />
    </template>

    <!-- TELEFON: wyszukiwanie + filtry, przyklejone u góry listy -->
    <div
      v-if="!isWide"
      class="sticky top-0 z-10 flex flex-col gap-2.5 border-b border-surface-200 bg-surface-0 px-4 pb-2.5 pt-3 dark:border-surface-800 dark:bg-surface-950"
    >
      <div class="flex gap-2">
        <IconField class="min-w-0 flex-1">
          <InputIcon class="pi pi-search" />
          <InputText
            v-model="searchInput"
            type="search"
            enterkeyhint="search"
            placeholder="Szukaj w katalogu…"
            aria-label="Szukaj w katalogu"
            class="h-11"
            fluid
          />
        </IconField>
        <span class="relative shrink-0">
          <Button
            icon="pi pi-sliders-h"
            outlined
            severity="secondary"
            class="h-11 w-11"
            :aria-label="`Filtry i sortowanie${sheetFilterCount ? ` (aktywne: ${sheetFilterCount})` : ''}`"
            @click="showFilters = true"
          />
          <span
            v-if="sheetFilterCount"
            class="pointer-events-none absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-xs font-bold text-primary-contrast"
            aria-hidden="true"
          >
            {{ sheetFilterCount }}
          </span>
        </span>
      </div>
      <div class="flex items-center gap-2 text-sm text-surface-600 dark:text-surface-400">
        <div class="-my-1 flex min-w-0 flex-1 gap-1.5 overflow-x-auto py-1">
          <button
            v-for="filter in activeFilters"
            :key="filter.key"
            type="button"
            class="inline-flex h-8 shrink-0 items-center gap-1 rounded-full bg-surface-100 pl-3 pr-2 text-surface-800 dark:bg-surface-800 dark:text-surface-100"
            :aria-label="`Usuń filtr: ${filter.label}`"
            @click="filter.remove()"
          >
            <span class="max-w-44 truncate">{{ filter.label }}</span>
            <i class="pi pi-times text-xs text-surface-500" aria-hidden="true" />
          </button>
        </div>
        <span class="shrink-0">{{ firstLoad ? 'Wczytywanie…' : totalLabel }}</span>
      </div>
    </div>

    <div class="mx-auto flex w-full max-w-330 flex-col gap-4 md:px-8 md:pb-10 md:pt-7">
      <!-- KOMPUTER: nagłówek i pasek filtrów -->
      <template v-if="isWide">
        <div class="flex items-baseline gap-3">
          <h1 class="text-[1.75rem] font-bold text-surface-900 dark:text-surface-0">Książki</h1>
          <span v-if="!activeFilters.length && total" class="text-surface-600 dark:text-surface-400">
            {{ total }} w katalogu
          </span>
        </div>
        <BooksFilterBar :category-options="categoryOptions" :series-options="seriesOptions" />
        <div
          v-if="activeFilters.length"
          class="flex flex-wrap items-center gap-2 text-sm text-surface-600 dark:text-surface-400"
        >
          Filtry:
          <button
            v-for="filter in activeFilters"
            :key="filter.key"
            type="button"
            class="inline-flex h-7 items-center gap-1.5 rounded-full bg-surface-100 pl-3 pr-2 text-surface-800 hover:bg-surface-200 dark:bg-surface-800 dark:text-surface-100 dark:hover:bg-surface-700"
            :aria-label="`Usuń filtr: ${filter.label}`"
            @click="filter.remove()"
          >
            <span class="max-w-60 truncate">{{ filter.label }}</span>
            <i class="pi pi-times text-xs text-surface-500" aria-hidden="true" />
          </button>
          <button type="button" class="font-semibold text-primary hover:underline" @click="clearAll">
            Wyczyść wszystkie
          </button>
          <span class="ml-auto">{{ totalLabel }}</span>
        </div>
      </template>

      <p v-if="isError" class="px-4 text-red-600 md:px-0 dark:text-red-400">Nie udało się wczytać książek.</p>

      <!-- PUSTA LISTA -->
      <div v-else-if="!firstLoad && !loading && books.length === 0" class="flex flex-col gap-2 px-4 py-6 md:px-0">
        <p class="text-surface-700 dark:text-surface-200">
          {{ activeFilters.length ? 'Nie znaleziono książek dla wybranych filtrów.' : 'Katalog jest pusty.' }}
        </p>
        <BooksNotFoundSearch v-if="showAiSearch" :context="searchContext" />
      </div>

      <!-- KOMPUTER: lista -->
      <div
        v-else-if="isWide"
        role="table"
        aria-label="Książki"
        class="relative overflow-hidden rounded-2xl border border-surface-200 dark:border-surface-800"
        :aria-busy="loading"
      >
        <div
          role="row"
          :class="BOOK_ROW_GRID"
          class="bg-surface-50 px-4 py-2.5 text-xs font-semibold uppercase tracking-wider text-surface-600 dark:bg-surface-900 dark:text-surface-400"
        >
          <span aria-hidden="true" />
          <span role="columnheader">Tytuł i autor</span>
          <span role="columnheader">Cykl</span>
          <span role="columnheader" class="hidden lg:block">Kategoria</span>
          <span role="columnheader" class="w-57 text-right">Akcje</span>
        </div>
        <p v-if="firstLoad" class="border-t border-surface-200 px-4 py-6 text-surface-600 dark:border-surface-800">
          Wczytywanie…
        </p>
        <BookCatalogRow
          v-for="book in books"
          :key="book.id"
          :book="book"
          @add-to-shelf="addToShelf"
          @edit="editInCatalog"
          @delete="confirmDelete"
        />
        <ProgressBar
          v-if="loading && !firstLoad"
          mode="indeterminate"
          class="absolute inset-x-0 top-0 h-0.5!"
          aria-label="Wczytywanie"
        />
      </div>

      <!-- TELEFON: lista -->
      <div v-else>
        <p v-if="firstLoad" class="px-4 py-6 text-surface-600 dark:text-surface-400">Wczytywanie…</p>
        <BookCatalogRow
          v-for="book in books"
          :key="book.id"
          :book="book"
          compact
          @add-to-shelf="addToShelf"
          @edit="editInCatalog"
          @delete="confirmDelete"
        />
        <div v-if="infiniteQuery.hasNextPage.value" class="flex justify-center px-4 py-4">
          <Button
            label="Pokaż więcej"
            outlined
            class="w-full"
            :loading="infiniteQuery.isFetchingNextPage.value"
            @click="infiniteQuery.fetchNextPage()"
          />
        </div>
        <p
          v-else-if="books.length && !firstLoad"
          class="px-4 py-4 text-center text-sm text-surface-500 dark:text-surface-400"
        >
          To już wszystkie ({{ totalLabel }}).
        </p>
      </div>

      <!-- KOMPUTER: strony -->
      <div
        v-if="isWide && total > 0"
        class="flex flex-wrap items-center gap-3 text-sm text-surface-600 dark:text-surface-400"
      >
        <span>{{ rangeLabel }}</span>
        <Paginator
          class="ml-auto"
          :first="first"
          :rows="pageSize"
          :total-records="total"
          :rows-per-page-options="BOOKS_PAGE_SIZE_OPTIONS"
          template="PrevPageLink PageLinks NextPageLink RowsPerPageDropdown"
          :pt="{ root: { class: 'bg-transparent! p-0!' } }"
          @page="onPage"
        />
      </div>
    </div>
  </MainPageShell>
</template>
