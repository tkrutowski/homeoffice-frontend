<script setup lang="ts">
  import { computed, ref } from 'vue';
  import { useRouter } from 'vue-router';
  import TheMenuLibrary from '@/features/library/_shared/TheMenuLibrary.vue';
  import MainPageShell from '@/components/layout/MainPageShell.vue';
  import { ReadingStatus, type BookStatistic, type UserBook } from '@/features/library/shelf/types';
  import {
    useBookStatisticsQuery,
    useUserbooksByStatusAndYearQuery,
  } from '@/features/library/shelf/queries/useUserbooksQueries';
  import { useBookstoresQuery } from '@/features/library/bookstores/queries/useBookstoresQueries';
  import { useAuthorsListQuery } from '@/features/library/authors/queries/useAuthorsQueries';
  import { useTheme } from '@/composables/useTheme';
  import { UtilsService } from '@/service/UtilsService';

  /**
   * Statystyki: wybrany rok w centrum (domyślnie bieżący) albo „Wszystkie lata”.
   * Rok: kafelki, miesiące (słupek → Półka / Przeczytane z tego roku), księgarnie i autorzy liczone w przeglądarce
   * z przeczytanych w tym roku. Wszystkie lata: liczby z `GET /bookstore` i `GET /author`. Zawsze: lata wg wydania
   * (`GET /userbook/statistics`) + tabela danych. Kolory wydań - paleta kategoryczna sprawdzona walidatorem
   * (jasny / ciemny motyw osobno); przy wykresach zawsze liczby i legenda.
   */
  const router = useRouter();
  const { isDark } = useTheme();

  const currentYear = new Date().getFullYear();
  /** 0 = wszystkie lata. */
  const selectedYear = ref(currentYear);
  const allYears = computed(() => selectedYear.value === 0);

  const { data: statisticsData, isLoading: loadingStats } = useBookStatisticsQuery();
  const statistics = computed<BookStatistic[]>(() =>
    [...(statisticsData.value ?? [])].filter(s => s.year).sort((a, b) => a.year - b.year)
  );
  const { data: readData, isLoading: loadingRead } = useUserbooksByStatusAndYearQuery(
    ReadingStatus.READ,
    () => selectedYear.value || currentYear,
    () => !allYears.value
  );
  const readInYear = computed<UserBook[]>(() => (allYears.value ? [] : (readData.value ?? [])));
  const { data: bookstoresData } = useBookstoresQuery();
  const { data: authorsData } = useAuthorsListQuery();

  //
  // ROKI
  //
  const RECENT_YEARS = 4;
  const yearsWithData = computed(() => {
    const years = new Set(statistics.value.filter(s => total(s) > 0).map(s => s.year));
    years.add(currentYear);
    return [...years].sort((a, b) => b - a);
  });
  const recentYears = computed(() => yearsWithData.value.slice(0, RECENT_YEARS).sort((a, b) => a - b));
  const olderYears = computed(() =>
    yearsWithData.value.slice(RECENT_YEARS).map(year => ({ label: String(year), value: year }))
  );
  const olderSelected = computed(() => !allYears.value && !recentYears.value.includes(selectedYear.value));

  //
  // LICZBY
  //
  const total = (s: BookStatistic | undefined) => (s ? s.book + s.ebook + s.audiobook : 0);
  const statFor = (year: number) => statistics.value.find(s => s.year === year);
  const sumAll = computed<BookStatistic>(() =>
    statistics.value.reduce(
      (acc, s) => ({
        year: 0,
        book: acc.book + s.book,
        ebook: acc.ebook + s.ebook,
        audiobook: acc.audiobook + s.audiobook,
      }),
      { year: 0, book: 0, ebook: 0, audiobook: 0 }
    )
  );
  const scope = computed<BookStatistic>(() =>
    allYears.value
      ? sumAll.value
      : (statFor(selectedYear.value) ?? { year: selectedYear.value, book: 0, ebook: 0, audiobook: 0 })
  );
  const scopeTotal = computed(() => total(scope.value));
  const recordYear = computed(() =>
    statistics.value.reduce<BookStatistic | null>((best, s) => (!best || total(s) > total(best) ? s : best), null)
  );
  const firstYear = computed(() => statistics.value.find(s => total(s) > 0)?.year ?? null);

  const deltaLabel = computed(() => {
    if (allYears.value) return null;
    const previous = total(statFor(selectedYear.value - 1));
    const diff = scopeTotal.value - previous;
    if (!previous && !diff) return null;
    if (diff === 0) return `tyle samo co w ${selectedYear.value - 1}`;
    return `${diff > 0 ? '▲' : '▼'} ${Math.abs(diff)} ${diff > 0 ? 'więcej' : 'mniej'} niż w ${selectedYear.value - 1} (${previous})`;
  });

  const MONTHS = ['sty', 'lut', 'mar', 'kwi', 'maj', 'cze', 'lip', 'sie', 'wrz', 'paź', 'lis', 'gru'];
  const MONTH_NAMES = [
    'styczeń',
    'luty',
    'marzec',
    'kwiecień',
    'maj',
    'czerwiec',
    'lipiec',
    'sierpień',
    'wrzesień',
    'październik',
    'listopad',
    'grudzień',
  ];
  const monthCounts = computed(() => {
    const counts = Array<number>(12).fill(0);
    for (const ub of readInYear.value) if (ub.readTo) counts[new Date(ub.readTo).getMonth()]++;
    return counts;
  });
  const average = computed(() => {
    if (allYears.value) {
      const years = statistics.value.filter(s => total(s) > 0).length;
      return years ? scopeTotal.value / years : 0;
    }
    const months = selectedYear.value === currentYear ? new Date().getMonth() + 1 : 12;
    return scopeTotal.value / months;
  });
  const bestMonth = computed(() => {
    const max = Math.max(...monthCounts.value);
    return max > 0 ? { name: MONTH_NAMES[monthCounts.value.indexOf(max)], count: max } : null;
  });
  const formatNumber = (value: number) => value.toLocaleString('pl-PL', { maximumFractionDigits: 1 });

  const EDITIONS = [
    { key: 'audiobook', label: 'Audiobook' },
    { key: 'ebook', label: 'E-book' },
    { key: 'book', label: 'Książka' },
  ] as const;

  //
  // KOLORY (paleta kategoryczna: jasny / ciemny krok tych samych odcieni)
  //
  const colors = computed(() =>
    isDark.value
      ? {
          book: '#338ced',
          audiobook: '#e76624',
          ebook: '#00a888',
          grid: '#27272a',
          text: '#a1a1aa',
          surface: '#18181b',
        }
      : {
          book: '#257de0',
          audiobook: '#f47230',
          ebook: '#00b894',
          grid: '#e4e4e7',
          text: '#52525b',
          surface: '#ffffff',
        }
  );

  //
  // KSIĘGARNIE / AUTORZY
  //
  interface Row {
    key: string;
    label: string;
    count: number;
    to: { name: string; params: { id: number } } | null;
  }
  const bookstoreRows = computed<Row[]>(() => {
    const stores = bookstoresData.value ?? [];
    if (allYears.value) {
      return stores
        .filter(s => (s.readCount ?? 0) > 0)
        .map(s => ({
          key: `s${s.id}`,
          label: s.name,
          count: s.readCount ?? 0,
          to: { name: 'BookstoreDetail', params: { id: s.id } },
        }))
        .sort((a, b) => b.count - a.count);
    }
    const counts = new Map<number, number>();
    for (const ub of readInYear.value) counts.set(ub.idBookstore ?? 0, (counts.get(ub.idBookstore ?? 0) ?? 0) + 1);
    return [...counts.entries()]
      .map(([id, count]) => {
        const store = stores.find(s => s.id === id);
        return {
          key: `s${id}`,
          label: store?.name ?? 'Bez księgarni',
          count,
          to: store ? { name: 'BookstoreDetail', params: { id } } : null,
        };
      })
      .sort((a, b) => b.count - a.count);
  });
  const bookstoreMax = computed(() => Math.max(1, ...bookstoreRows.value.map(row => row.count)));

  const TOP_AUTHORS = 5;
  const authorRows = computed<Row[]>(() => {
    if (allYears.value) {
      return (authorsData.value ?? [])
        .filter(a => (a.readCount ?? 0) > 0)
        .map(a => ({
          key: `a${a.id}`,
          label: `${a.firstName} ${a.lastName}`.trim(),
          count: a.readCount ?? 0,
          to: { name: 'AuthorDetail', params: { id: a.id } },
        }))
        .sort((a, b) => b.count - a.count)
        .slice(0, TOP_AUTHORS);
    }
    const counts = new Map<number, Row>();
    for (const ub of readInYear.value) {
      for (const author of ub.book?.authors ?? []) {
        const row = counts.get(author.id) ?? {
          key: `a${author.id}`,
          label: `${author.firstName} ${author.lastName}`.trim(),
          count: 0,
          to: { name: 'AuthorDetail', params: { id: author.id } },
        };
        row.count++;
        counts.set(author.id, row);
      }
    }
    return [...counts.values()]
      .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, 'pl'))
      .slice(0, TOP_AUTHORS);
  });
  const initials = (name: string) =>
    name
      .split(/\s+/)
      .map(word => word.charAt(0))
      .filter(char => /\p{Lu}/u.test(char))
      .slice(0, 2)
      .join('');

  //
  // WYKRESY
  //
  const monthChartData = computed(() => ({
    labels: MONTHS,
    datasets: [
      {
        label: 'Przeczytane',
        data: monthCounts.value,
        backgroundColor: colors.value.book,
        hoverBackgroundColor: colors.value.book,
        borderRadius: 4,
        borderSkipped: 'start' as const,
        maxBarThickness: 36,
      },
    ],
  }));
  const axisOptions = computed(() => ({
    x: { grid: { display: false }, ticks: { color: colors.value.text }, border: { color: colors.value.grid } },
    y: {
      beginAtZero: true,
      ticks: { color: colors.value.text, precision: 0 },
      grid: { color: colors.value.grid },
      border: { display: false },
    },
  }));
  const monthChartOptions = computed(() => ({
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: {
        displayColors: false,
        callbacks: {
          title: (items: { dataIndex: number }[]) => `${MONTH_NAMES[items[0].dataIndex]} ${selectedYear.value}`,
          label: (item: { parsed: { y: number } }) =>
            `${item.parsed.y} ${UtilsService.pluralPl(item.parsed.y, 'przeczytana', 'przeczytane', 'przeczytanych')}`,
          footer: () => 'Kliknij, aby zobaczyć książki',
        },
      },
    },
    scales: axisOptions.value,
    onClick: () => openReadShelf(selectedYear.value),
    onHover: (event: { native?: { target?: EventTarget | null } }, elements: unknown[]) => {
      const target = event.native?.target as HTMLElement | undefined;
      if (target) target.style.cursor = elements.length ? 'pointer' : 'default';
    },
  }));

  const yearChartData = computed(() => ({
    labels: statistics.value.map(s => String(s.year)),
    datasets: [
      { key: 'book', label: 'Książka', radius: 0 },
      { key: 'ebook', label: 'E-book', radius: 0 },
      { key: 'audiobook', label: 'Audiobook', radius: 4 },
    ].map(edition => ({
      label: edition.label,
      data: statistics.value.map(s => s[edition.key as 'book' | 'ebook' | 'audiobook']),
      backgroundColor: colors.value[edition.key as 'book' | 'ebook' | 'audiobook'],
      hoverBackgroundColor: colors.value[edition.key as 'book' | 'ebook' | 'audiobook'],
      // 2 px odstępu między segmentami w kolorze tła karty.
      borderColor: colors.value.surface,
      borderWidth: { top: 2 },
      borderSkipped: false as const,
      borderRadius: edition.radius ? { topLeft: edition.radius, topRight: edition.radius } : 0,
      maxBarThickness: 44,
    })),
  }));
  const yearChartOptions = computed(() => ({
    responsive: true,
    maintainAspectRatio: false,
    interaction: { mode: 'index' as const, intersect: false },
    plugins: {
      legend: {
        position: 'top' as const,
        align: 'end' as const,
        reverse: true,
        labels: { color: colors.value.text, boxWidth: 10, boxHeight: 10, useBorderRadius: true, borderRadius: 2 },
      },
      tooltip: {
        callbacks: {
          footer: (items: { parsed: { y: number } }[]) =>
            `Razem: ${items.reduce((sum, item) => sum + item.parsed.y, 0)}`,
        },
      },
    },
    scales: {
      x: { ...axisOptions.value.x, stacked: true },
      y: { ...axisOptions.value.y, stacked: true },
    },
    onClick: (_event: unknown, elements: { index: number }[]) => {
      const stat = elements.length ? statistics.value[elements[0].index] : null;
      if (stat) selectedYear.value = stat.year;
    },
    onHover: (event: { native?: { target?: EventTarget | null } }, elements: unknown[]) => {
      const target = event.native?.target as HTMLElement | undefined;
      if (target) target.style.cursor = elements.length ? 'pointer' : 'default';
    },
  }));

  const showTable = ref(false);

  function openReadShelf(year: number) {
    void router.push({ name: 'UserBooksRead', query: { year: String(year) } });
  }

  const loading = computed(() => loadingStats.value || (!allYears.value && loadingRead.value));
  const scopeLabel = computed(() => (allYears.value ? 'wszystkich latach' : String(selectedYear.value)));

  const pillClass = (active: boolean) =>
    active
      ? 'border-surface-400 bg-surface-200 font-semibold text-surface-900 dark:border-surface-500 dark:bg-surface-700 dark:text-surface-0'
      : 'border-surface-300 text-surface-600 hover:border-surface-400 dark:border-surface-700 dark:text-surface-400';
  const cardClass =
    'flex flex-col gap-3 rounded-2xl border border-surface-200 bg-surface-0 p-4 md:p-5 dark:border-surface-800 dark:bg-surface-900';
</script>

<template>
  <MainPageShell>
    <template #top>
      <TheMenuLibrary />
    </template>

    <div class="mx-auto flex w-full max-w-310 flex-col gap-4 px-4 py-4 md:gap-5 md:px-8 md:py-7">
      <div class="flex flex-wrap items-center gap-3">
        <h1 class="flex-1 text-[1.375rem] font-bold text-surface-900 md:text-[1.75rem] dark:text-surface-0">
          Statystyki
        </h1>
        <div
          class="-mx-4 flex w-[calc(100%+2rem)] gap-1.5 overflow-x-auto px-4 [scrollbar-width:none] md:mx-0 md:w-auto md:px-0"
          role="group"
          aria-label="Rok"
        >
          <button
            type="button"
            class="h-9 shrink-0 rounded-full border px-3.5 text-sm transition-colors"
            :class="pillClass(allYears)"
            :aria-pressed="allYears"
            @click="selectedYear = 0"
          >
            Wszystkie lata
          </button>
          <Select
            v-if="olderYears.length"
            :model-value="olderSelected ? selectedYear : null"
            :options="olderYears"
            option-label="label"
            option-value="value"
            placeholder="Starsze…"
            size="small"
            aria-label="Starsze lata"
            class="shrink-0"
            @update:model-value="selectedYear = $event"
          />
          <button
            v-for="year in recentYears"
            :key="year"
            type="button"
            class="h-9 shrink-0 rounded-full border px-3.5 text-sm transition-colors"
            :class="pillClass(selectedYear === year)"
            :aria-pressed="selectedYear === year"
            @click="selectedYear = year"
          >
            {{ year }}
          </button>
        </div>
      </div>

      <!-- KAFELKI -->
      <section aria-label="Podsumowanie" class="grid grid-cols-2 gap-2.5 md:grid-cols-4 md:gap-3.5">
        <div :class="cardClass" class="gap-1!">
          <span class="text-xs text-surface-600 md:text-sm dark:text-surface-400">
            Przeczytane w {{ scopeLabel }}
          </span>
          <span class="text-3xl font-bold text-surface-900 md:text-[2.125rem] dark:text-surface-0">{{
            scopeTotal
          }}</span>
          <span v-if="deltaLabel" class="text-xs text-surface-600 md:text-sm dark:text-surface-400">{{
            deltaLabel
          }}</span>
        </div>
        <div :class="cardClass" class="gap-1!">
          <span class="text-xs text-surface-600 md:text-sm dark:text-surface-400">
            {{ allYears ? 'Średnio w roku' : 'Średnio w miesiącu' }}
          </span>
          <span class="text-3xl font-bold text-surface-900 md:text-[2.125rem] dark:text-surface-0">
            {{ formatNumber(average) }}
          </span>
          <span v-if="!allYears && bestMonth" class="text-xs text-surface-600 md:text-sm dark:text-surface-400">
            najwięcej: {{ bestMonth.name }} ({{ bestMonth.count }})
          </span>
          <span v-else-if="allYears && recordYear" class="text-xs text-surface-600 md:text-sm dark:text-surface-400">
            rekord: {{ recordYear.year }} ({{ total(recordYear) }})
          </span>
        </div>
        <div :class="cardClass" class="col-span-2 gap-2!">
          <span class="text-xs text-surface-600 md:text-sm dark:text-surface-400">Według wydania</span>
          <span v-if="scopeTotal" class="flex h-2.5 gap-0.5" aria-hidden="true">
            <span
              v-for="edition in EDITIONS"
              v-show="scope[edition.key] > 0"
              :key="edition.key"
              class="first:rounded-l last:rounded-r"
              :style="{ flex: scope[edition.key], background: colors[edition.key] }"
            />
          </span>
          <span class="flex flex-wrap gap-x-4 gap-y-1 text-sm text-surface-800 dark:text-surface-100">
            <span v-for="edition in EDITIONS" :key="edition.key" class="inline-flex items-center gap-1.5">
              <span class="h-2.5 w-2.5 rounded-sm" :style="{ background: colors[edition.key] }" aria-hidden="true" />
              {{ edition.label }} <b>{{ scope[edition.key] }}</b>
            </span>
          </span>
          <span v-if="allYears && firstYear" class="text-xs text-surface-600 dark:text-surface-400">
            od {{ firstYear }}
          </span>
        </div>
      </section>

      <p v-if="loading" class="text-surface-600 dark:text-surface-400">Wczytywanie…</p>

      <div class="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] lg:gap-3.5">
        <!-- MIESIĄCE (rok) / LATA (wszystkie) -->
        <section v-if="!allYears" :class="cardClass" :aria-label="`Przeczytane w miesiącach ${selectedYear}`">
          <div class="flex items-baseline gap-2.5">
            <h2 class="flex-1 font-bold text-surface-900 dark:text-surface-0">Miesiące {{ selectedYear }}</h2>
            <button
              type="button"
              class="text-sm font-semibold text-primary hover:underline"
              @click="openReadShelf(selectedYear)"
            >
              Książki →
            </button>
          </div>
          <div class="h-52 md:h-60">
            <Chart type="bar" :data="monthChartData" :options="monthChartOptions" class="h-full" />
          </div>
        </section>

        <!-- KSIĘGARNIE -->
        <section :class="cardClass" aria-label="Księgarnie">
          <div class="flex items-baseline gap-2.5">
            <h2 class="flex-1 font-bold text-surface-900 dark:text-surface-0">
              Skąd {{ allYears ? '(wszystkie lata)' : `w ${selectedYear}` }}
            </h2>
            <router-link :to="{ name: 'Bookstores' }" class="text-sm font-semibold text-primary hover:underline">
              Księgarnie →
            </router-link>
          </div>
          <p v-if="!bookstoreRows.length" class="text-sm text-surface-600 dark:text-surface-400">Brak danych.</p>
          <ul v-else class="flex flex-col gap-2">
            <li
              v-for="row in bookstoreRows"
              :key="row.key"
              class="grid grid-cols-[7rem_minmax(0,1fr)_2rem] items-center gap-2.5 text-sm"
            >
              <router-link
                v-if="row.to"
                :to="row.to"
                class="truncate text-surface-800 hover:underline dark:text-surface-100"
              >
                {{ row.label }}
              </router-link>
              <span v-else class="truncate text-surface-500 dark:text-surface-400">{{ row.label }}</span>
              <span
                class="h-3 rounded-r"
                :style="{ width: `${(row.count / bookstoreMax) * 100}%`, background: colors.book }"
              />
              <span class="text-right font-semibold text-surface-900 dark:text-surface-0">{{ row.count }}</span>
            </li>
          </ul>
        </section>

        <!-- LATA WG WYDANIA -->
        <!-- Wszystkie lata: wykres lat na pierwszym miejscu (zamiast miesięcy) -->
        <section :class="[cardClass, { 'order-first': allYears }]" aria-label="Przeczytane w latach według wydania">
          <div class="flex items-baseline gap-2.5">
            <h2 class="flex-1 font-bold text-surface-900 dark:text-surface-0">Lata według wydania</h2>
            <button
              type="button"
              class="text-sm font-semibold text-primary hover:underline"
              @click="showTable = !showTable"
            >
              {{ showTable ? 'Pokaż wykres' : 'Pokaż tabelę' }}
            </button>
          </div>
          <div v-if="!showTable" class="h-56 md:h-64">
            <Chart type="bar" :data="yearChartData" :options="yearChartOptions" class="h-full" />
          </div>
          <div v-else class="overflow-x-auto">
            <table class="w-full text-sm">
              <thead>
                <tr class="text-left text-surface-600 dark:text-surface-400">
                  <th class="py-1.5 pr-3 font-semibold">Rok</th>
                  <th v-for="edition in EDITIONS" :key="edition.key" class="py-1.5 pr-3 text-right font-semibold">
                    {{ edition.label }}
                  </th>
                  <th class="py-1.5 text-right font-semibold">Razem</th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="stat in [...statistics].reverse()"
                  :key="stat.year"
                  class="border-t border-surface-200 text-surface-800 dark:border-surface-800 dark:text-surface-100"
                >
                  <td class="py-1.5 pr-3">{{ stat.year }}</td>
                  <td v-for="edition in EDITIONS" :key="edition.key" class="py-1.5 pr-3 text-right tabular-nums">
                    {{ stat[edition.key] }}
                  </td>
                  <td class="py-1.5 text-right font-semibold tabular-nums">{{ total(stat) }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <!-- AUTORZY -->
        <section :class="cardClass" aria-label="Najczęściej czytani autorzy">
          <h2 class="font-bold text-surface-900 dark:text-surface-0">
            Najczęściej czytani {{ allYears ? '(wszystkie lata)' : `w ${selectedYear}` }}
          </h2>
          <p v-if="!authorRows.length" class="text-sm text-surface-600 dark:text-surface-400">Brak danych.</p>
          <ul v-else class="flex flex-col gap-1">
            <li v-for="row in authorRows" :key="row.key">
              <router-link
                v-if="row.to"
                :to="row.to"
                class="flex items-center gap-2.5 rounded-lg px-1 py-1.5 text-sm hover:bg-surface-100 dark:hover:bg-surface-800"
              >
                <span
                  class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-surface-200 text-xs font-bold text-surface-700 dark:bg-surface-800 dark:text-surface-200"
                  aria-hidden="true"
                >
                  {{ initials(row.label) }}
                </span>
                <span class="min-w-0 flex-1 truncate text-surface-800 dark:text-surface-100">{{ row.label }}</span>
                <span class="font-bold text-surface-900 dark:text-surface-0">{{ row.count }}</span>
              </router-link>
            </li>
          </ul>
        </section>
      </div>
    </div>
  </MainPageShell>
</template>
