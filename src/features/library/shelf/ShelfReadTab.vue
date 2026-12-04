<script setup lang="ts">
  import { computed, ref } from 'vue';
  import moment from 'moment';
  import { useRoute } from 'vue-router';
  import noCover from '@/assets/images/no_cover.png';
  import { EditionType, ReadingStatus, type UserBook } from '@/features/library/shelf/types';
  import {
    useBookStatisticsQuery,
    useUserbooksByStatusAndYearQuery,
  } from '@/features/library/shelf/queries/useUserbooksQueries';
  import { TranslationService } from '@/service/TranslationService';
  import { useBookDetails } from '@/features/library/catalog/useBookDetails';

  /**
   * Zakładka „Przeczytane”: rok jako pigułki (ostatnie 4 + „Starsze…”), podsumowanie wg wydania, filtr wydania,
   * okładki pogrupowane po miesiącu zakończenia. Kliknięcie otwiera kartę książki (tam edycja / usuwanie).
   */
  const currentYear = new Date().getFullYear();
  // `?year=2024` (np. z Statystyk) wybiera rok na wejściu.
  const route = useRoute();
  const yearFromQuery = Number(route.query.year);
  const selectedYear = ref(
    Number.isInteger(yearFromQuery) && yearFromQuery > 1900 && yearFromQuery <= currentYear
      ? yearFromQuery
      : currentYear
  );

  const { data: statisticsData } = useBookStatisticsQuery();
  // Lata z czymkolwiek przeczytanym (ze statystyk) + zawsze bieżący, malejąco.
  const years = computed(() => {
    const withData = (statisticsData.value ?? []).filter(s => s.book + s.ebook + s.audiobook > 0).map(s => s.year);
    return [...new Set([currentYear, ...withData])].sort((a, b) => b - a);
  });
  const RECENT_YEARS = 4;
  const recentYears = computed(() => years.value.slice(0, RECENT_YEARS));
  const olderYears = computed(() =>
    years.value.slice(RECENT_YEARS).map(year => ({ label: String(year), value: year }))
  );
  const olderSelected = computed(() => !recentYears.value.includes(selectedYear.value));

  const { data, isLoading } = useUserbooksByStatusAndYearQuery(ReadingStatus.READ, selectedYear);
  const userbooks = computed<UserBook[]>(() => data.value ?? []);

  const countOf = (edition: EditionType) => userbooks.value.filter(ub => ub.editionType === edition).length;
  const summary = computed(() => ({
    total: userbooks.value.length,
    book: countOf(EditionType.BOOK),
    ebook: countOf(EditionType.EBOOK),
    audiobook: countOf(EditionType.AUDIOBOOK),
  }));

  const editionFilter = ref<EditionType | 'ALL'>('ALL');
  const editionOptions = computed(() =>
    [
      { value: 'ALL' as const, label: 'Wszystkie', count: summary.value.total },
      { value: EditionType.BOOK, label: 'Książki', count: summary.value.book },
      { value: EditionType.EBOOK, label: 'E-booki', count: summary.value.ebook },
      { value: EditionType.AUDIOBOOK, label: 'Audiobooki', count: summary.value.audiobook },
    ].filter(option => option.value === 'ALL' || option.count > 0)
  );

  const monthFormatter = new Intl.DateTimeFormat('pl-PL', { month: 'long', year: 'numeric' });
  const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
  const finishedTime = (ub: UserBook) => (ub.readTo ? new Date(ub.readTo).getTime() : 0);

  const groups = computed(() => {
    const filtered = userbooks.value
      .filter(ub => editionFilter.value === 'ALL' || ub.editionType === editionFilter.value)
      .sort((a, b) => finishedTime(b) - finishedTime(a));
    const byMonth = new Map<string, { label: string; items: UserBook[] }>();
    for (const ub of filtered) {
      const key = ub.readTo ? moment(ub.readTo).format('YYYY-MM') : 'none';
      const label = ub.readTo ? capitalize(monthFormatter.format(new Date(ub.readTo))) : 'Bez daty zakończenia';
      if (!byMonth.has(key)) byMonth.set(key, { label, items: [] });
      byMonth.get(key)!.items.push(ub);
    }
    return [...byMonth.entries()].map(([key, group]) => ({ key, ...group }));
  });

  function selectYear(year: number) {
    selectedYear.value = year;
    editionFilter.value = 'ALL';
  }

  const { openBookDetails } = useBookDetails();

  const yearClass = (active: boolean) =>
    active
      ? 'border-primary bg-primary text-primary-contrast'
      : 'border-surface-300 text-surface-700 hover:border-surface-400 dark:border-surface-600 dark:text-surface-300';
  const chipClass = (active: boolean) =>
    active
      ? 'border-surface-400 bg-surface-200 text-surface-900 dark:border-surface-500 dark:bg-surface-700 dark:text-surface-0'
      : 'border-surface-300 text-surface-600 hover:border-surface-400 dark:border-surface-700 dark:text-surface-400';
</script>

<template>
  <div class="flex flex-col gap-4">
    <div class="flex flex-wrap items-center gap-x-3 gap-y-3">
      <div class="-mx-4 flex gap-2 overflow-x-auto px-4 md:mx-0 md:px-0" role="group" aria-label="Rok">
        <button
          v-for="year in recentYears"
          :key="year"
          type="button"
          class="h-9 shrink-0 rounded-full border px-4 text-sm font-semibold transition-colors"
          :class="yearClass(selectedYear === year)"
          :aria-pressed="selectedYear === year"
          @click="selectYear(year)"
        >
          {{ year }}
        </button>
        <Select
          v-if="olderYears.length > 0"
          :model-value="olderSelected ? selectedYear : null"
          :options="olderYears"
          option-label="label"
          option-value="value"
          placeholder="Starsze…"
          size="small"
          class="shrink-0 rounded-full!"
          :class="{ 'border-primary!': olderSelected }"
          aria-label="Starsze lata"
          @update:model-value="selectYear($event)"
        />
      </div>
      <p class="text-sm text-surface-600 md:ml-auto dark:text-surface-400">
        {{ summary.total }} przeczytanych
        <template v-if="summary.book"> · {{ summary.book }} książek</template>
        <template v-if="summary.ebook"> · {{ summary.ebook }} e-booków</template>
        <template v-if="summary.audiobook"> · {{ summary.audiobook }} audiobooków</template>
      </p>
    </div>

    <div v-if="editionOptions.length > 2" class="flex flex-wrap gap-2" role="group" aria-label="Wydanie">
      <button
        v-for="option in editionOptions"
        :key="option.value"
        type="button"
        class="h-8 rounded-full border px-3 text-sm transition-colors"
        :class="chipClass(editionFilter === option.value)"
        :aria-pressed="editionFilter === option.value"
        @click="editionFilter = option.value"
      >
        {{ option.label }}
      </button>
    </div>

    <p v-if="isLoading" class="text-surface-600 dark:text-surface-400">Wczytywanie…</p>
    <p v-else-if="groups.length === 0" class="py-8 text-center text-surface-600 dark:text-surface-400">
      Brak przeczytanych książek w {{ selectedYear }} roku.
    </p>

    <section v-for="group in groups" :key="group.key" class="flex flex-col gap-3">
      <h2 class="pt-1 text-sm font-bold text-surface-700 dark:text-surface-300">
        {{ group.label }} <span class="font-medium text-surface-500">· {{ group.items.length }}</span>
      </h2>
      <div class="grid grid-cols-3 gap-3 sm:grid-cols-[repeat(auto-fill,minmax(8.75rem,1fr))] sm:gap-5">
        <button
          v-for="ub in group.items"
          :key="ub.id"
          type="button"
          class="flex min-w-0 flex-col gap-1.5 text-left"
          :aria-label="`Karta książki: ${ub.book?.title}`"
          @click="ub.book && openBookDetails(ub.book.id)"
        >
          <span class="relative block">
            <img
              :src="ub.book?.cover || noCover"
              alt=""
              class="aspect-2/3 w-full rounded-lg border border-surface-200 object-cover transition-opacity hover:opacity-85 dark:border-surface-700"
            />
            <span
              class="absolute bottom-1.5 left-1.5 hidden rounded-full bg-black/65 px-2 py-0.5 text-[11px] font-semibold text-white sm:inline"
            >
              {{ TranslationService.translateEnum('EditionType', ub.editionType).toLowerCase() }}
            </span>
          </span>
          <span class="truncate text-xs font-semibold text-surface-900 sm:text-sm dark:text-surface-0">
            {{ ub.book?.title }}
          </span>
          <span class="truncate text-[11px] text-surface-600 sm:text-xs dark:text-surface-400">
            <span class="hidden sm:inline">{{ ub.book?.authors?.[0]?.lastName }} · </span>
            {{ ub.readTo ? moment(ub.readTo).format('DD.MM') : '' }}
          </span>
        </button>
      </div>
    </section>
  </div>
</template>
