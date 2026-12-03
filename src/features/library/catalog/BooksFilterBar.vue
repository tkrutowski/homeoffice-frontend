<script setup lang="ts">
  import { computed, ref } from 'vue';
  import { BOOKS_SORT_OPTIONS, useBooksCatalog } from '@/features/library/catalog/useBooksCatalog';

  /** Komputer: wyszukiwanie, filtry Autor / Kategoria / Cykl (okienka) i sortowanie nad listą książek. */
  const props = defineProps<{
    categoryOptions: string[];
    seriesOptions: string[];
  }>();

  const { searchInput, authorInput, categories, series, sortKey } = useBooksCatalog();

  const authorPopover = ref();
  const categoryPopover = ref();
  const seriesPopover = ref();

  const authorLabel = computed(() => (authorInput.value.trim() ? `Autor: ${authorInput.value.trim()}` : 'Autor'));
  const countLabel = (label: string, count: number) => (count ? `${label} · ${count}` : label);

  const buttonClass = (active: boolean) =>
    active
      ? 'border-primary bg-primary-50 text-primary-800 font-semibold dark:bg-primary-950 dark:text-primary-200'
      : 'border-surface-300 text-surface-700 hover:border-surface-400 dark:border-surface-600 dark:text-surface-200';

  const listboxPt = { root: { class: 'w-80 border-0!' }, listContainer: { class: 'max-h-80!' } };
  const categoryOptionsCount = computed(() => props.categoryOptions.length);
</script>

<template>
  <div class="flex flex-wrap items-center gap-2.5">
    <IconField class="w-full max-w-96 min-w-60 flex-1 lg:flex-none">
      <InputIcon class="pi pi-search" />
      <InputText
        v-model="searchInput"
        type="search"
        placeholder="Szukaj w katalogu (tytuł, autor, cykl)…"
        aria-label="Szukaj w katalogu"
        fluid
      />
    </IconField>

    <button
      type="button"
      class="inline-flex h-10.5 items-center gap-2 rounded-lg border px-3.5 text-sm transition-colors"
      :class="buttonClass(!!authorInput.trim())"
      aria-haspopup="dialog"
      @click="authorPopover?.toggle($event)"
    >
      <span class="max-w-48 truncate">{{ authorLabel }}</span>
      <i class="pi pi-chevron-down text-xs" aria-hidden="true" />
    </button>
    <Popover ref="authorPopover">
      <label for="books-author-filter" class="mb-2 block text-sm font-semibold">Autor</label>
      <InputText
        id="books-author-filter"
        v-model="authorInput"
        placeholder="Nazwisko lub imię…"
        class="w-72"
        autofocus
      />
    </Popover>

    <button
      type="button"
      class="inline-flex h-10.5 items-center gap-2 rounded-lg border px-3.5 text-sm transition-colors"
      :class="buttonClass(categories.length > 0)"
      aria-haspopup="dialog"
      @click="categoryPopover?.toggle($event)"
    >
      {{ countLabel('Kategoria', categories.length) }}
      <i class="pi pi-chevron-down text-xs" aria-hidden="true" />
    </button>
    <Popover ref="categoryPopover" :pt="{ content: { class: 'p-0!' } }">
      <Listbox
        v-model="categories"
        :options="categoryOptions"
        multiple
        :filter="categoryOptionsCount > 8"
        filter-placeholder="Szukaj kategorii…"
        empty-message="Brak kategorii"
        aria-label="Kategorie"
        :pt="listboxPt"
      />
    </Popover>

    <button
      type="button"
      class="inline-flex h-10.5 items-center gap-2 rounded-lg border px-3.5 text-sm transition-colors"
      :class="buttonClass(series.length > 0)"
      aria-haspopup="dialog"
      @click="seriesPopover?.toggle($event)"
    >
      {{ countLabel('Cykl', series.length) }}
      <i class="pi pi-chevron-down text-xs" aria-hidden="true" />
    </button>
    <Popover ref="seriesPopover" :pt="{ content: { class: 'p-0!' } }">
      <Listbox
        v-model="series"
        :options="seriesOptions"
        multiple
        filter
        filter-placeholder="Szukaj cyklu…"
        empty-message="Brak cykli"
        empty-filter-message="Nie ma takiego cyklu"
        aria-label="Cykle"
        :pt="listboxPt"
      />
    </Popover>

    <div class="ml-auto flex items-center gap-2">
      <label for="books-sort" class="text-sm text-surface-600 dark:text-surface-400">Sortuj</label>
      <Select
        v-model="sortKey"
        input-id="books-sort"
        :options="BOOKS_SORT_OPTIONS"
        option-label="label"
        option-value="value"
        class="w-52"
      />
    </div>
  </div>
</template>
