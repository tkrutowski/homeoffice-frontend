<script setup lang="ts">
  import { computed } from 'vue';
  import moment from 'moment';
  import { useAuthorizationStore } from '@/stores/authorization';
  import {
    useBookStatisticsQuery,
    useUserbooksByStatusAndYearQuery,
  } from '@/features/library/shelf/queries/useUserbooksQueries';
  import { seriesWithNewBooks, useSeriesListQuery } from '@/features/library/series/queries/useSeriesQueries';
  import { isRealSeries } from '@/features/library/series/seriesSource';
  import { ReadingStatus } from '@/features/library/shelf/types';
  import { UtilsService } from '@/service/UtilsService';
  import ModuleCard from '@/features/home/ModuleCard.vue';
  import ModuleCardAction from '@/features/home/ModuleCardAction.vue';
  import noCover from '@/assets/images/no_cover.png';

  /** Karta Biblioteki: „Czytam teraz” (pierwsza książka + miniatury), przeczytane w tym roku, cykle z nowościami. */
  const authStore = useAuthorizationStore();
  const enabled = computed(() => authStore.hasAccessLibrary);
  const currentYear = new Date().getFullYear();

  // Te same klucze co tablica Library - przejście do modułu nie pobiera ich drugi raz.
  const readNowQuery = useUserbooksByStatusAndYearQuery(ReadingStatus.READ_NOW, currentYear, enabled);
  const statisticsQuery = useBookStatisticsQuery(enabled);
  const seriesQuery = useSeriesListQuery(enabled);

  const readNow = computed(() => (readNowQuery.data.value ?? []).filter(userbook => userbook.book));
  const featured = computed(() => readNow.value[0] ?? null);
  const others = computed(() => readNow.value.slice(1, 4));

  const readThisYear = computed(() => {
    const stat = (statisticsQuery.data.value ?? []).find(s => s.year === currentYear);
    return stat ? stat.book + stat.ebook + stat.audiobook : 0;
  });
  const newInSeries = computed(() => seriesWithNewBooks(seriesQuery.data.value).length);

  const subtitle = computed(() => (readNow.value.length ? `Czytam teraz · ${readNow.value.length}` : 'Moja półka'));
  const coverOf = (cover: string | null | undefined) => (cover ? cover : noCover);
</script>

<template>
  <ModuleCard
    icon="pi-book"
    title="Biblioteka"
    :subtitle="subtitle"
    :to="{ name: 'LibraryHome' }"
    :locked="!authStore.hasAccessLibrary"
  >
    <div v-if="readNowQuery.isPending.value" class="flex gap-3.5">
      <Skeleton width="5.25rem" height="7.875rem" />
      <div class="flex flex-1 flex-col gap-2">
        <Skeleton height="1.25rem" />
        <Skeleton height="1rem" width="60%" />
      </div>
    </div>
    <router-link v-else-if="featured?.book" :to="{ name: 'LibraryHome' }" class="flex gap-3.5">
      <img
        :src="coverOf(featured.book.cover)"
        alt=""
        class="h-28 w-[4.75rem] shrink-0 rounded-md border border-surface-200 object-cover dark:border-surface-700 md:h-[7.875rem] md:w-[5.25rem]"
      />
      <span class="flex min-w-0 flex-col gap-1.5">
        <span class="line-clamp-2 text-base font-semibold text-surface-900 dark:text-surface-0">
          {{ featured.book.title }}
        </span>
        <span class="truncate text-sm text-surface-600 dark:text-surface-400">
          {{ UtilsService.displayAuthors(featured.book.authors) }}
        </span>
        <span
          v-if="isRealSeries(featured.book.series)"
          class="self-start rounded-full bg-primary-50 px-2 py-0.5 text-xs font-semibold text-primary-700 dark:bg-primary-950 dark:text-primary-300"
        >
          {{ featured.book.series.title
          }}<template v-if="featured.book.bookInSeriesNo"> #{{ featured.book.bookInSeriesNo }}</template>
        </span>
        <span v-if="featured.readFrom" class="text-xs text-surface-600 dark:text-surface-400">
          od {{ moment(featured.readFrom).format('DD.MM') }}
        </span>
      </span>
    </router-link>
    <p v-else class="m-0 text-sm text-surface-600 dark:text-surface-400">
      Nic teraz nie czytasz.
      <router-link :to="{ name: 'UserBooksToRead' }" class="font-semibold text-primary hover:underline">
        Wybierz z poczekalni
      </router-link>
    </p>

    <div v-if="others.length" class="hidden gap-2 md:flex" aria-label="Pozostałe czytane książki">
      <img
        v-for="userbook in others"
        :key="userbook.id"
        :src="coverOf(userbook.book?.cover)"
        :alt="userbook.book?.title ?? ''"
        :title="userbook.book?.title"
        class="h-15 w-10 rounded border border-surface-200 object-cover dark:border-surface-700"
      />
    </div>

    <div class="grid grid-cols-2 gap-2.5 border-t border-surface-200 pt-3.5 dark:border-surface-700">
      <span class="flex flex-col gap-0.5">
        <b class="text-[22px] text-surface-900 dark:text-surface-0">{{ readThisYear }}</b>
        <span class="text-xs text-surface-600 dark:text-surface-400">przeczytane w {{ currentYear }}</span>
      </span>
      <router-link :to="{ name: 'Series' }" class="flex flex-col gap-0.5">
        <b class="text-[22px]" :class="newInSeries ? 'text-primary' : 'text-surface-900 dark:text-surface-0'">
          {{ newInSeries }}
        </b>
        <span class="text-xs text-surface-600 dark:text-surface-400">
          {{ UtilsService.pluralPl(newInSeries, 'cykl', 'cykle', 'cykli') }} z nowościami
        </span>
      </router-link>
    </div>

    <template #actions>
      <ModuleCardAction
        primary
        icon="pi-plus"
        label="Książka"
        :to="{ name: 'Book', params: { isEdit: 'false', bookId: 0 } }"
      />
      <ModuleCardAction label="Półka" :to="{ name: 'UserBooksReadNow' }" />
    </template>
  </ModuleCard>
</template>
