<script setup lang="ts">
  import { computed, nextTick, ref, watch } from 'vue';
  import { useQueryClient } from '@tanstack/vue-query';
  import { useToast } from 'primevue/usetoast';
  import noCover from '@/assets/images/no_cover.png';
  import type { Book } from '@/features/library/catalog/types';
  import type { Series } from '@/features/library/series/types';
  import { useBooksInSeriesQuery, useNewBooksInSeriesQuery } from '@/features/library/catalog/queries/useBooksQueries';
  import { libraryKeys } from '@/features/library/_shared/queryKeys';
  import { useBookDetails } from '@/features/library/catalog/useBookDetails';
  import ReadNowActions from '@/features/library/shelf/ReadNowActions.vue';
  import NewBookDialog from '@/features/library/catalog/NewBookDialog.vue';
  import { UtilsService } from '@/service/UtilsService';
  import {
    isSameVolume,
    sortVolumes,
    VOLUME_STATE_BADGE,
    VOLUME_STATE_LABELS,
    VOLUME_STATE_SEGMENT,
    volumeState,
  } from '@/features/library/series/seriesVolumes';

  /**
   * Tomy cyklu: pasek postępu (segment na tom) i siatka okładek (telefon: lista) ze statusem na półce
   * (`Book.shelfStatus` z `GET /book/series/{id}`). Kandydaci spoza biblioteki pojawiają się po `checkNew(url)`
   * („＋ Do katalogu” → `NewBookDialog`). Okładka książki z katalogu otwiera kartę książki.
   */
  const props = defineProps<{
    series: Series;
  }>();

  const toast = useToast();
  const queryClient = useQueryClient();
  const { openBookDetails } = useBookDetails();

  const seriesId = computed(() => props.series.id);
  const { data: booksData, isLoading } = useBooksInSeriesQuery(seriesId);

  /** Nowe tomy ze źródła, których nie ma jeszcze w katalogu (do zmiany cyklu). */
  const candidates = ref<Book[]>([]);
  watch(seriesId, () => (candidates.value = []));

  const volumes = computed(() => {
    const fromDb = booksData.value ?? [];
    const extra = candidates.value.filter(candidate => !fromDb.some(book => isSameVolume(book, candidate)));
    return sortVolumes([...fromDb, ...extra]);
  });

  const states = computed(() => volumes.value.map(volumeState));
  const readCount = computed(() => states.value.filter(state => state === 'read').length);
  const inCatalogCount = computed(() => states.value.filter(state => state !== 'new').length);
  const reading = computed(() => volumes.value.filter(book => volumeState(book) === 'reading'));
  const progressLabel = computed(() => {
    const parts = [`przeczytane ${readCount.value} z ${inCatalogCount.value}`];
    if (reading.value.length) {
      parts.push(`czytasz ${reading.value.map(book => `tom ${book.bookInSeriesNo || '?'}`).join(', ')}`);
    }
    const newCount = volumes.value.length - inCatalogCount.value;
    if (newCount)
      parts.push(`${newCount} ${UtilsService.pluralPl(newCount, 'nowy', 'nowe', 'nowych')} poza biblioteką`);
    return parts.join(' · ');
  });

  //
  // SPRAWDZANIE NOWYCH TOMÓW
  //
  const checkUrl = ref('');
  const { refetch: fetchNewVolumes, isFetching: checking } = useNewBooksInSeriesQuery(seriesId, checkUrl, false);

  async function checkNew(url: string) {
    checkUrl.value = url;
    await nextTick();
    const result = await fetchNewVolumes();
    if (result.isError) {
      toast.add({ severity: 'error', summary: 'Błąd', detail: 'Nie udało się sprawdzić nowych tomów.', life: 4000 });
      return;
    }
    const fromDb = booksData.value ?? [];
    const found = (result.data ?? []).filter(candidate => !fromDb.some(book => isSameVolume(book, candidate)));
    candidates.value = found;
    // Backend zapisuje datę sprawdzenia i znacznik nowości cyklu.
    void queryClient.invalidateQueries({ queryKey: libraryKeys.series.all() });
    toast.add({
      severity: found.length ? 'success' : 'info',
      summary: 'Sprawdzono cykl',
      detail: found.length
        ? `Znaleziono ${found.length} ${UtilsService.pluralPl(found.length, 'nowy tom', 'nowe tomy', 'nowych tomów')} spoza biblioteki.`
        : 'Brak nowych tomów.',
      life: 4000,
    });
  }

  //
  // AKCJE NA TOMACH
  //
  const actions = ref<InstanceType<typeof ReadNowActions> | null>(null);

  const showNewBookDialog = ref(false);
  const bookToAdd = ref<Book | null>(null);
  function addToCatalog(book: Book) {
    bookToAdd.value = book;
    showNewBookDialog.value = true;
  }
  function onBookSaved(saved: Book) {
    candidates.value = candidates.value.filter(candidate => !isSameVolume(candidate, saved));
  }

  function open(book: Book) {
    if (book.id) openBookDetails(book.id);
    else addToCatalog(book);
  }

  defineExpose({ checkNew, checking });
</script>

<template>
  <ReadNowActions ref="actions" />
  <NewBookDialog
    v-if="bookToAdd"
    v-model:visible="showNewBookDialog"
    :book-to-add="bookToAdd"
    @saved="onBookSaved"
    @close="showNewBookDialog = false"
  />

  <div class="flex flex-col gap-5">
    <!-- POSTĘP -->
    <section
      v-if="volumes.length"
      aria-label="Postęp w cyklu"
      class="flex flex-col gap-2.5 rounded-2xl border border-surface-200 bg-surface-0 p-4 dark:border-surface-800 dark:bg-surface-900"
    >
      <p class="text-sm text-surface-700 dark:text-surface-200">
        <span class="font-bold text-surface-900 dark:text-surface-0">Postęp</span> · {{ progressLabel }}
      </p>
      <div class="flex gap-1" aria-hidden="true">
        <span
          v-for="(state, index) in states"
          :key="index"
          class="h-2 min-w-0 flex-1 rounded-full"
          :class="VOLUME_STATE_SEGMENT[state]"
        />
      </div>
    </section>

    <p v-if="isLoading" class="text-surface-600 dark:text-surface-400">Wczytywanie tomów…</p>
    <p v-else-if="!volumes.length" class="text-surface-600 dark:text-surface-400">
      W katalogu nie ma jeszcze książek z tego cyklu. Sprawdź nowe tomy w źródle cyklu.
    </p>

    <!-- TOMY: telefon lista, od md siatka okładek -->
    <ul
      v-else
      class="-mx-4 flex flex-col md:mx-0 md:grid md:grid-cols-[repeat(auto-fill,minmax(9.5rem,1fr))] md:gap-x-4 md:gap-y-5"
    >
      <li
        v-for="book in volumes"
        :key="`${book.id}-${book.bookInSeriesNo}-${book.title}`"
        class="flex items-center gap-3 border-b border-surface-200 py-2.5 pl-4 pr-2 md:flex-col md:items-stretch md:gap-1.5 md:border-0 md:p-0 dark:border-surface-800"
        :class="{ 'opacity-75': !book.id }"
      >
        <button
          type="button"
          class="relative shrink-0"
          :aria-label="book.id ? `Karta książki: ${book.title}` : `Dodaj do katalogu: ${book.title}`"
          @click="open(book)"
        >
          <img
            :src="book.cover || noCover"
            alt=""
            loading="lazy"
            class="h-16.5 w-11 rounded-md object-cover md:aspect-[2/3] md:h-auto md:w-full md:rounded-lg"
            :class="
              book.id
                ? 'border border-surface-200 dark:border-surface-700'
                : 'border border-dashed border-surface-400 dark:border-surface-500'
            "
          />
          <span
            class="absolute left-1.5 top-1.5 hidden rounded-md px-1.5 py-0.5 text-[11px] font-bold md:block"
            :class="VOLUME_STATE_BADGE[volumeState(book)]"
          >
            {{ VOLUME_STATE_LABELS[volumeState(book)] }}
          </span>
        </button>
        <div class="flex min-w-0 flex-1 flex-col gap-0.5">
          <span class="text-[11px] font-bold uppercase tracking-wide text-surface-500 dark:text-surface-400">
            Tom {{ book.bookInSeriesNo || '?' }}
          </span>
          <button
            type="button"
            class="line-clamp-2 text-left text-[15px] font-semibold leading-snug text-surface-900 hover:underline md:text-sm dark:text-surface-0"
            @click="open(book)"
          >
            {{ book.title }}
          </button>
          <span
            class="mt-0.5 self-start rounded-md px-1.5 py-0.5 text-[11px] font-bold md:hidden"
            :class="VOLUME_STATE_BADGE[volumeState(book)]"
          >
            {{ VOLUME_STATE_LABELS[volumeState(book)] }}
          </span>
        </div>
        <template v-if="volumeState(book) === 'catalog' || volumeState(book) === 'new'">
          <Button
            icon="pi pi-plus"
            text
            rounded
            class="h-11 w-11 shrink-0 md:hidden"
            :aria-label="book.id ? 'Dodaj na półkę' : 'Dodaj do katalogu'"
            @click="book.id ? actions?.addToShelf(book.id) : addToCatalog(book)"
          />
          <Button
            :label="book.id ? 'Na półkę' : 'Do katalogu'"
            icon="pi pi-plus"
            outlined
            size="small"
            class="mt-1 hidden md:inline-flex"
            @click="book.id ? actions?.addToShelf(book.id) : addToCatalog(book)"
          />
        </template>
      </li>
    </ul>
  </div>
</template>
