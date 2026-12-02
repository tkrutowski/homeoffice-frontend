<script setup lang="ts">
  import { computed } from 'vue';
  import moment from 'moment';
  import noCover from '@/assets/images/no_cover.png';
  import { ReadingStatus, type UserBook } from '@/features/library/shelf/types';
  import { useUserbooksByStatusAndYearQuery } from '@/features/library/shelf/queries/useUserbooksQueries';
  import { useBookDetails } from '@/features/library/catalog/useBookDetails';

  /**
   * „Ostatnio przeczytane” na tablicy: 8 ostatnich książek po dacie zakończenia. Ten sam klucz zapytania co widok
   * „Przeczytane” dla bieżącego roku (współdzielony cache); poprzedni rok dociągany tylko, gdy w bieżącym jest mniej
   * niż 8 pozycji (np. w styczniu). Telefon: rząd przewijany w bok; od md siatka.
   */
  const LIMIT = 8;
  const currentYear = new Date().getFullYear();

  const { data: currentData, isLoading } = useUserbooksByStatusAndYearQuery(ReadingStatus.READ, currentYear);
  const needPreviousYear = computed(() => currentData.value !== undefined && currentData.value.length < LIMIT);
  const { data: previousData } = useUserbooksByStatusAndYearQuery(
    ReadingStatus.READ,
    currentYear - 1,
    needPreviousYear
  );

  const finishedTime = (userbook: UserBook) => (userbook.readTo ? new Date(userbook.readTo).getTime() : 0);

  const recent = computed<UserBook[]>(() =>
    [...(currentData.value ?? []), ...(needPreviousYear.value ? (previousData.value ?? []) : [])]
      .sort((a, b) => finishedTime(b) - finishedTime(a))
      .slice(0, LIMIT)
  );

  const { openBookDetails } = useBookDetails();
</script>

<template>
  <section aria-labelledby="recently-read-heading" class="flex flex-col gap-3">
    <div class="flex items-center justify-between">
      <h2 id="recently-read-heading" class="text-xl font-bold text-surface-900 dark:text-surface-0">
        Ostatnio przeczytane
      </h2>
      <router-link :to="{ name: 'UserBooksRead' }" class="px-1 py-2.5 text-sm font-semibold text-primary">
        Wszystkie →
      </router-link>
    </div>

    <p v-if="isLoading" class="text-sm text-surface-600 dark:text-surface-400">Wczytywanie…</p>
    <p v-else-if="recent.length === 0" class="text-sm text-surface-600 dark:text-surface-400">
      Brak przeczytanych książek w tym i poprzednim roku.
    </p>
    <div
      v-else
      class="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-1 md:mx-0 md:grid md:grid-cols-4 md:gap-4 md:overflow-visible md:px-0 lg:grid-cols-8"
    >
      <button
        v-for="ub in recent"
        :key="ub.id"
        type="button"
        class="flex w-24 shrink-0 snap-start flex-col gap-1.5 text-left md:w-auto"
        :aria-label="`Karta książki: ${ub.book?.title}`"
        @click="ub.book && openBookDetails(ub.book.id)"
      >
        <img
          :src="ub.book?.cover || noCover"
          alt=""
          class="aspect-2/3 w-full rounded-lg border border-surface-200 object-cover transition-opacity hover:opacity-85 dark:border-surface-700"
        />
        <span class="truncate text-sm font-semibold text-surface-900 dark:text-surface-0">{{ ub.book?.title }}</span>
        <span class="text-xs text-surface-600 dark:text-surface-400">
          {{ ub.readTo ? moment(ub.readTo).format('DD.MM.YYYY') : '' }}
        </span>
      </button>
    </div>
  </section>
</template>
