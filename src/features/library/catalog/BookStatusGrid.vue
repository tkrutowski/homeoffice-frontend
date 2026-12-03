<script setup lang="ts">
  import { ref } from 'vue';
  import noCover from '@/assets/images/no_cover.png';
  import type { Book } from '@/features/library/catalog/types';
  import { useBookDetails } from '@/features/library/catalog/useBookDetails';
  import ReadNowActions from '@/features/library/shelf/ReadNowActions.vue';
  import { isRealSeries } from '@/features/library/series/seriesSource';
  import { VOLUME_STATE_BADGE, VOLUME_STATE_LABELS, volumeState } from '@/features/library/series/seriesVolumes';

  /**
   * Książki z katalogu jako siatka okładek (telefon: lista) ze stanem na półce (`Book.shelfStatus`).
   * Okładka / tytuł otwiera kartę książki, książka spoza półki ma „Na półkę” (`ReadNowActions.addToShelf`).
   * Używane na stronie autora (grupy wg cykli); `showVolume` = numer tomu nad tytułem.
   */
  defineProps<{
    books: Book[];
    showVolume?: boolean;
  }>();

  const { openBookDetails } = useBookDetails();
  const actions = ref<InstanceType<typeof ReadNowActions> | null>(null);

  const volumeLabel = (book: Book) =>
    isRealSeries(book.series) && book.bookInSeriesNo ? `Tom ${book.bookInSeriesNo}` : null;
</script>

<template>
  <ReadNowActions ref="actions" />
  <ul
    class="-mx-4 flex flex-col md:mx-0 md:grid md:grid-cols-[repeat(auto-fill,minmax(8.5rem,1fr))] md:gap-x-4 md:gap-y-5"
  >
    <li
      v-for="book in books"
      :key="book.id"
      class="flex items-center gap-3 border-b border-surface-200 py-2.5 pl-4 pr-2 md:flex-col md:items-stretch md:gap-1.5 md:border-0 md:p-0 dark:border-surface-800"
    >
      <button
        type="button"
        class="relative shrink-0"
        :aria-label="`Karta książki: ${book.title}`"
        @click="openBookDetails(book.id)"
      >
        <img
          :src="book.cover || noCover"
          alt=""
          loading="lazy"
          class="h-16.5 w-11 rounded-md border border-surface-200 object-cover md:aspect-[2/3] md:h-auto md:w-full md:rounded-lg dark:border-surface-700"
        />
        <span
          class="absolute left-1.5 top-1.5 hidden rounded-md px-1.5 py-0.5 text-[11px] font-bold md:block"
          :class="VOLUME_STATE_BADGE[volumeState(book)]"
        >
          {{ VOLUME_STATE_LABELS[volumeState(book)] }}
        </span>
      </button>
      <div class="flex min-w-0 flex-1 flex-col gap-0.5">
        <span
          v-if="showVolume && volumeLabel(book)"
          class="text-[11px] font-bold uppercase tracking-wide text-surface-500 dark:text-surface-400"
        >
          {{ volumeLabel(book) }}
        </span>
        <button
          type="button"
          class="line-clamp-2 text-left text-[15px] font-semibold leading-snug text-surface-900 hover:underline md:text-sm dark:text-surface-0"
          @click="openBookDetails(book.id)"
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
      <template v-if="volumeState(book) === 'catalog'">
        <Button
          icon="pi pi-plus"
          text
          rounded
          class="h-11 w-11 shrink-0 md:hidden"
          aria-label="Dodaj na półkę"
          @click="actions?.addToShelf(book.id)"
        />
        <Button
          label="Na półkę"
          icon="pi pi-plus"
          outlined
          size="small"
          class="mt-1 hidden md:inline-flex"
          @click="actions?.addToShelf(book.id)"
        />
      </template>
    </li>
  </ul>
</template>
