<script setup lang="ts">
  import { computed } from 'vue';
  import { BOOKS_SORT_OPTIONS, useBooksCatalog } from '@/features/library/catalog/useBooksCatalog';
  import { UtilsService } from '@/service/UtilsService';

  /**
   * Telefon: filtry i sortowanie listy książek w panelu od dołu. Zmiany działają od razu (lista pod spodem
   * się odświeża), przycisk na dole tylko zamyka panel i pokazuje liczbę wyników.
   */
  const visible = defineModel<boolean>('visible', { required: true });
  const props = defineProps<{
    categoryOptions: string[];
    seriesOptions: string[];
    total: number;
    loading: boolean;
  }>();

  const { authorInput, categories, series, sortKey, clearAll } = useBooksCatalog();

  function toggleCategory(name: string) {
    categories.value = categories.value.includes(name)
      ? categories.value.filter(item => item !== name)
      : [...categories.value, name];
  }

  function clear() {
    clearAll();
    sortKey.value = 'recent';
  }

  const showLabel = computed(() =>
    props.loading
      ? 'Szukam…'
      : `Pokaż ${props.total} ${UtilsService.pluralPl(props.total, 'książkę', 'książki', 'książek')}`
  );

  const pillClass = (active: boolean) =>
    active
      ? 'border-primary bg-primary-50 text-primary-800 font-semibold dark:bg-primary-950 dark:text-primary-200'
      : 'border-surface-300 text-surface-700 dark:border-surface-600 dark:text-surface-200';
</script>

<template>
  <Drawer
    v-model:visible="visible"
    position="bottom"
    :pt="{
      root: { class: 'h-auto! max-h-[88dvh] rounded-t-2xl' },
      header: { class: 'pb-1!' },
      content: { class: 'flex flex-col gap-5 px-5!' },
      footer: {
        class:
          'border-t border-surface-200 px-4! pt-3! pb-[calc(0.75rem+env(safe-area-inset-bottom))]! dark:border-surface-700',
      },
    }"
  >
    <template #header>
      <div class="flex flex-1 items-center">
        <h2 class="flex-1 text-lg font-bold text-surface-900 dark:text-surface-0">Filtry i sortowanie</h2>
        <Button label="Wyczyść" text class="mr-1" @click="clear" />
      </div>
    </template>

    <fieldset class="flex min-w-0 flex-col gap-2">
      <legend class="mb-2 text-sm font-bold text-surface-900 dark:text-surface-0">Sortuj</legend>
      <div class="grid grid-cols-2 gap-2">
        <button
          v-for="option in BOOKS_SORT_OPTIONS"
          :key="option.value"
          type="button"
          class="h-10 rounded-full border px-3 text-sm"
          :class="pillClass(sortKey === option.value)"
          :aria-pressed="sortKey === option.value"
          @click="sortKey = option.value"
        >
          {{ option.label }}
        </button>
      </div>
    </fieldset>

    <div class="flex flex-col gap-2">
      <label for="books-sheet-author" class="text-sm font-bold text-surface-900 dark:text-surface-0">Autor</label>
      <InputText id="books-sheet-author" v-model="authorInput" placeholder="Nazwisko lub imię…" class="h-11" fluid />
    </div>

    <fieldset v-if="categoryOptions.length" class="flex min-w-0 flex-col">
      <legend class="mb-2 text-sm font-bold text-surface-900 dark:text-surface-0">Kategoria</legend>
      <div class="flex flex-wrap gap-2">
        <button
          v-for="name in categoryOptions"
          :key="name"
          type="button"
          class="h-9 rounded-full border px-3 text-sm"
          :class="pillClass(categories.includes(name))"
          :aria-pressed="categories.includes(name)"
          @click="toggleCategory(name)"
        >
          {{ name }}
        </button>
      </div>
    </fieldset>

    <div class="flex flex-col gap-2 pb-2">
      <label for="books-sheet-series" class="text-sm font-bold text-surface-900 dark:text-surface-0">Cykl</label>
      <MultiSelect
        v-model="series"
        input-id="books-sheet-series"
        :options="seriesOptions"
        filter
        filter-placeholder="Szukaj cyklu…"
        placeholder="Wybierz cykle…"
        display="chip"
        :max-selected-labels="3"
        empty-filter-message="Nie ma takiego cyklu"
        class="min-h-11"
        fluid
      />
    </div>

    <template #footer>
      <Button :label="showLabel" class="h-12 w-full" @click="visible = false" />
    </template>
  </Drawer>
</template>
