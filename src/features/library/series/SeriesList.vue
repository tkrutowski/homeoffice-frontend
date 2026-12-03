<script setup lang="ts">
  import { computed, ref } from 'vue';
  import type { Series } from '@/features/library/series/types';
  import { isSeriesInProgress } from '@/features/library/series/seriesVolumes';

  /**
   * Lista cykli: wyszukiwanie, filtry (wszystkie / z nowościami / w trakcie), wiersz z postępem
   * (`bookCount` / `readCount` z `GET /series`). Wiersz to link do `/library/series/:id`.
   */
  const props = defineProps<{
    series: Series[];
    loading: boolean;
    selectedId: number | null;
  }>();
  const emit = defineEmits<{
    (e: 'add'): void;
  }>();

  type Filter = 'all' | 'new' | 'progress';
  const filter = ref<Filter>('all');
  const search = ref('');

  const counts = computed(() => ({
    all: props.series.length,
    new: props.series.filter(s => s.hasNewBooks).length,
    progress: props.series.filter(isSeriesInProgress).length,
  }));
  const filters: { value: Filter; label: string }[] = [
    { value: 'all', label: 'Wszystkie' },
    { value: 'new', label: 'Z nowościami' },
    { value: 'progress', label: 'W trakcie' },
  ];

  const visible = computed(() => {
    const term = search.value.trim().toLowerCase();
    return props.series
      .filter(s => filter.value !== 'new' || s.hasNewBooks)
      .filter(s => filter.value !== 'progress' || isSeriesInProgress(s))
      .filter(s => !term || s.title.toLowerCase().includes(term) || s.description?.toLowerCase().includes(term));
  });

  const percent = (s: Series) => {
    const total = s.bookCount ?? 0;
    return total ? Math.round(((s.readCount ?? 0) / total) * 100) : 0;
  };

  const chipClass = (active: boolean) =>
    active
      ? 'border-surface-400 bg-surface-200 text-surface-900 dark:border-surface-500 dark:bg-surface-700 dark:text-surface-0'
      : 'border-surface-300 text-surface-600 hover:border-surface-400 dark:border-surface-700 dark:text-surface-400';
</script>

<template>
  <div class="flex min-h-0 flex-1 flex-col">
    <div class="flex flex-col gap-3 px-4 pb-3 pt-4 md:px-5 md:pt-5">
      <div class="hidden items-center gap-2 md:flex">
        <h1 class="flex-1 text-2xl font-bold text-surface-900 dark:text-surface-0">
          Cykle <span class="text-base font-medium text-surface-500">{{ counts.all }}</span>
        </h1>
        <Button label="Nowy cykl" icon="pi pi-plus" outlined size="small" @click="emit('add')" />
      </div>
      <div class="flex gap-2">
        <IconField class="min-w-0 flex-1">
          <InputIcon class="pi pi-search" />
          <InputText
            v-model="search"
            type="search"
            placeholder="Szukaj cyklu…"
            aria-label="Szukaj cyklu"
            class="h-11 md:h-10"
            fluid
          />
        </IconField>
        <Button
          icon="pi pi-plus"
          outlined
          class="h-11 w-11 shrink-0 md:hidden"
          aria-label="Nowy cykl"
          @click="emit('add')"
        />
      </div>
      <div class="-mx-4 flex gap-1.5 overflow-x-auto px-4 md:mx-0 md:px-0" role="group" aria-label="Filtr cykli">
        <button
          v-for="option in filters"
          :key="option.value"
          type="button"
          class="h-8 shrink-0 rounded-full border px-3 text-sm transition-colors"
          :class="chipClass(filter === option.value)"
          :aria-pressed="filter === option.value"
          @click="filter = option.value"
        >
          {{ option.label }}
          <span :class="option.value === 'new' && counts.new ? 'text-green-600 dark:text-green-400' : 'opacity-70'">
            {{ counts[option.value] }}
          </span>
        </button>
      </div>
    </div>

    <p v-if="loading && !series.length" class="px-5 py-4 text-surface-600 dark:text-surface-400">Wczytywanie…</p>
    <p v-else-if="!visible.length" class="px-5 py-4 text-surface-600 dark:text-surface-400">
      Nic nie pasuje do wyszukiwania.
    </p>
    <nav v-else aria-label="Cykle" class="min-h-0 flex-1 overflow-y-auto">
      <router-link
        v-for="item in visible"
        :key="item.id"
        :to="{ name: 'SeriesDetail', params: { id: item.id } }"
        :aria-current="item.id === selectedId ? 'page' : undefined"
        class="flex items-center gap-3 border-l-[3px] border-t border-surface-200 py-3 pl-3.5 pr-3 transition-colors hover:bg-surface-50 md:pl-4.5 dark:border-surface-800 dark:hover:bg-surface-900"
        :class="
          item.id === selectedId ? 'border-l-primary bg-primary-50 dark:bg-primary-950/40' : 'border-l-transparent'
        "
      >
        <span class="flex min-w-0 flex-1 flex-col gap-1.5">
          <span class="flex items-center gap-2">
            <span class="min-w-0 flex-1 truncate font-semibold text-surface-900 dark:text-surface-0">
              {{ item.title }}
            </span>
            <span
              v-if="item.hasNewBooks"
              class="shrink-0 rounded-full bg-green-100 px-2 py-0.5 text-[11px] font-bold text-green-800 dark:bg-green-900/60 dark:text-green-200"
            >
              NOWE
            </span>
          </span>
          <span v-if="item.bookCount" class="flex items-center gap-2.5 text-xs text-surface-600 dark:text-surface-400">
            <span class="h-1 flex-1 overflow-hidden rounded-full bg-surface-200 dark:bg-surface-800">
              <span class="block h-full rounded-full bg-primary" :style="{ width: `${percent(item)}%` }" />
            </span>
            {{ item.readCount ?? 0 }} z {{ item.bookCount }}
          </span>
          <span v-else class="text-xs text-surface-500 dark:text-surface-400">brak książek w katalogu</span>
        </span>
        <i class="pi pi-chevron-right text-xs text-surface-400 md:hidden" aria-hidden="true" />
      </router-link>
    </nav>
  </div>
</template>
