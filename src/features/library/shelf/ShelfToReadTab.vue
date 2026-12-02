<script setup lang="ts">
  import { computed, ref } from 'vue';
  import ShelfWaitingCard from '@/features/library/shelf/ShelfWaitingCard.vue';
  import { EditionType, OwnershipStatus, type UserBook } from '@/features/library/shelf/types';
  import { isRealSeries } from '@/features/library/series/seriesSource';

  /** Zakładka „Poczekalnia”: filtry (własność, wydanie), sortowanie, karty z „Zacznij czytać”. */
  const props = defineProps<{
    userbooks: UserBook[];
    loading: boolean;
    startingId: number | null;
  }>();
  const emit = defineEmits<{
    (e: 'start', userbook: UserBook): void;
    (e: 'edit', userbook: UserBook): void;
    (e: 'delete', userbook: UserBook): void;
  }>();

  type OwnershipFilter = 'ALL' | OwnershipStatus.HAVE | OwnershipStatus.WANT;
  const ownershipFilter = ref<OwnershipFilter>('ALL');
  const editionFilter = ref<EditionType | 'ALL'>('ALL');

  const countBy = (ownership: OwnershipStatus) => props.userbooks.filter(ub => ub.ownershipStatus === ownership).length;
  const ownershipOptions = computed<{ value: OwnershipFilter; label: string; count: number }[]>(() => [
    { value: 'ALL', label: 'Wszystkie', count: props.userbooks.length },
    { value: OwnershipStatus.HAVE, label: 'Posiadam', count: countBy(OwnershipStatus.HAVE) },
    { value: OwnershipStatus.WANT, label: 'Planuję zakup', count: countBy(OwnershipStatus.WANT) },
  ]);
  const EDITION_LABELS: Record<EditionType, string> = {
    [EditionType.BOOK]: 'Książki',
    [EditionType.EBOOK]: 'E-booki',
    [EditionType.AUDIOBOOK]: 'Audiobooki',
    [EditionType.ALL]: 'Wszystkie',
  };
  // Tylko wydania, które faktycznie są w poczekalni.
  const editionOptions = computed(() => {
    const present = new Set(props.userbooks.map(ub => ub.editionType));
    return [EditionType.BOOK, EditionType.EBOOK, EditionType.AUDIOBOOK]
      .filter(edition => present.has(edition))
      .map(edition => ({ value: edition, label: EDITION_LABELS[edition] }));
  });

  type SortKey = 'series' | 'title' | 'author';
  const sortKey = ref<SortKey>('series');
  const sortOptions = [
    { value: 'series', label: 'Cykl i tom' },
    { value: 'title', label: 'Tytuł' },
    { value: 'author', label: 'Autor' },
  ];

  const compareText = (a: string, b: string) => a.localeCompare(b, 'pl', { numeric: true, sensitivity: 'base' });
  const titleOf = (ub: UserBook) => ub.book?.title ?? '';
  const authorOf = (ub: UserBook) => ub.book?.authors?.[0]?.lastName ?? '';
  const seriesOf = (ub: UserBook) => (isRealSeries(ub.book?.series) ? ub.book!.series!.title : '');

  function compare(a: UserBook, b: UserBook): number {
    if (sortKey.value === 'title') return compareText(titleOf(a), titleOf(b));
    if (sortKey.value === 'author') return compareText(authorOf(a), authorOf(b)) || compareText(titleOf(a), titleOf(b));
    // Cykl i tom: najpierw książki z cyklu (po cyklu, potem numer tomu jako tekst), na końcu pojedyncze.
    const sa = seriesOf(a);
    const sb = seriesOf(b);
    if (sa && !sb) return -1;
    if (!sa && sb) return 1;
    return (
      compareText(sa, sb) ||
      compareText(a.book?.bookInSeriesNo ?? '', b.book?.bookInSeriesNo ?? '') ||
      compareText(titleOf(a), titleOf(b))
    );
  }

  const visible = computed(() =>
    props.userbooks
      .filter(ub => ownershipFilter.value === 'ALL' || ub.ownershipStatus === ownershipFilter.value)
      .filter(ub => editionFilter.value === 'ALL' || ub.editionType === editionFilter.value)
      .sort(compare)
  );

  const chipClass = (active: boolean) =>
    active
      ? 'border-surface-400 bg-surface-200 text-surface-900 dark:border-surface-500 dark:bg-surface-700 dark:text-surface-0'
      : 'border-surface-300 text-surface-600 hover:border-surface-400 dark:border-surface-700 dark:text-surface-400';
</script>

<template>
  <div class="flex flex-col gap-4">
    <div class="flex flex-wrap items-center gap-2">
      <div class="-mx-4 flex gap-2 overflow-x-auto px-4 md:mx-0 md:px-0" role="group" aria-label="Własność">
        <button
          v-for="option in ownershipOptions"
          :key="option.value"
          type="button"
          class="h-9 shrink-0 rounded-full border px-3 text-sm transition-colors"
          :class="chipClass(ownershipFilter === option.value)"
          :aria-pressed="ownershipFilter === option.value"
          @click="ownershipFilter = option.value"
        >
          {{ option.label }} <span class="opacity-70">{{ option.count }}</span>
        </button>
        <template v-if="editionOptions.length > 1">
          <span class="mx-1 w-px shrink-0 self-stretch bg-surface-300 dark:bg-surface-700" aria-hidden="true" />
          <button
            v-for="option in editionOptions"
            :key="option.value"
            type="button"
            class="h-9 shrink-0 rounded-full border px-3 text-sm transition-colors"
            :class="chipClass(editionFilter === option.value)"
            :aria-pressed="editionFilter === option.value"
            @click="editionFilter = editionFilter === option.value ? 'ALL' : option.value"
          >
            {{ option.label }}
          </button>
        </template>
      </div>
      <div class="ml-auto flex items-center gap-2">
        <label for="shelf-sort" class="text-sm text-surface-600 dark:text-surface-400">Sortuj</label>
        <Select
          v-model="sortKey"
          input-id="shelf-sort"
          :options="sortOptions"
          option-label="label"
          option-value="value"
          size="small"
        />
      </div>
    </div>

    <p v-if="loading && userbooks.length === 0" class="text-surface-600 dark:text-surface-400">Wczytywanie…</p>
    <p v-else-if="visible.length === 0" class="py-8 text-center text-surface-600 dark:text-surface-400">
      {{ userbooks.length === 0 ? 'Poczekalnia jest pusta.' : 'Nic nie pasuje do wybranych filtrów.' }}
    </p>
    <div v-else class="grid grid-cols-1 gap-3.5 md:grid-cols-[repeat(auto-fill,minmax(22rem,1fr))]">
      <ShelfWaitingCard
        v-for="ub in visible"
        :key="ub.id"
        :userbook="ub"
        :busy="startingId === ub.id"
        @start="emit('start', $event)"
        @edit="emit('edit', $event)"
        @delete="emit('delete', $event)"
      />
    </div>
  </div>
</template>
