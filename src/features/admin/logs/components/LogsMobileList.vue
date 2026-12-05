<script setup lang="ts">
  import { computed, ref, watch } from 'vue';
  import LogLevelTag from '@/features/admin/logs/components/LogLevelTag.vue';
  import { LOG_LEVEL_STYLES } from '@/features/admin/logs/logLevelStyles';
  import { useCopyLogDetails } from '@/features/admin/logs/composables/useCopyLogDetails';
  import type { LogRow } from '@/features/admin/logs/types';
  import { UtilsService } from '@/service/UtilsService';

  /**
   * Wpisy logów na telefonie (< md) zamiast `LogsTable`: czas · poziom · klasa, pod spodem komunikat
   * (historia: 2 linie, na żywo: 1 linia). Dotknięcie rozwija wątek, instancję, pełny logger, cały komunikat i „Kopiuj”.
   */
  const props = withDefaults(
    defineProps<{
      rows: LogRow[];
      loading?: boolean;
      /** Historia: najnowsze na górze, „Pokaż więcej” zamiast stronicowania; na żywo: kolejność przychodzenia. */
      history?: boolean;
      /** Historia pokazuje pełną datę, podgląd na żywo tylko godzinę. */
      showDate?: boolean;
      /** Pole „Szukaj w wynikach” nad listą. */
      searchable?: boolean;
      /** Ustawiona = lista przewija się wewnętrznie (podgląd na żywo, auto-przewijanie). */
      scrollHeight?: string;
      emptyTitle?: string;
      emptyHint?: string;
    }>(),
    {
      loading: false,
      history: false,
      showDate: true,
      searchable: false,
      scrollHeight: undefined,
      emptyTitle: 'Brak wpisów dla wybranych filtrów',
      emptyHint: 'Zmień filtry albo wyczyść wyszukiwanie.',
    }
  );

  const PAGE_SIZE = 50;
  const copyDetails = useCopyLogDetails();

  const search = ref('');
  const visibleCount = ref(PAGE_SIZE);
  const expanded = ref(new Set<number>());

  const filtered = computed(() => {
    const text = search.value.trim().toLowerCase();
    const rows = text
      ? props.rows.filter(row => row.logger?.toLowerCase().includes(text) || row.message?.toLowerCase().includes(text))
      : props.rows;
    return props.history
      ? [...rows].sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
      : rows;
  });
  const visible = computed(() => (props.history ? filtered.value.slice(0, visibleCount.value) : filtered.value));
  const remaining = computed(() => filtered.value.length - visible.value.length);

  // Nowe wyniki (inne filtry) - od początku listy.
  watch(
    () => props.rows,
    () => {
      visibleCount.value = PAGE_SIZE;
    }
  );

  function toggle(id: number) {
    const next = new Set(expanded.value);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    expanded.value = next;
  }

  const shortLogger = (logger: string) => logger?.split('.').pop() ?? '';
  const firstLine = (message: string) => message.split('\n', 1)[0];
  const extraLines = (message: string) => message.split('\n').length - 1;
  const time = (row: LogRow) =>
    props.showDate ? UtilsService.formatDateTimeMs(row.timestamp) : UtilsService.formatTimeMs(row.timestamp);

  // Pasek z lewej i tło dla ERROR / WARN - poziom widać bez czytania plakietki.
  const accentClass = (row: LogRow) =>
    row.level === 'ERROR'
      ? 'shadow-[inset_3px_0_0_var(--p-red-500)]'
      : row.level === 'WARN'
        ? 'shadow-[inset_3px_0_0_var(--p-amber-500)]'
        : '';

  const scrollRef = ref<HTMLElement | null>(null);
  /** Kontener przewijania - potrzebny podglądowi na żywo do auto-przewijania (jak w `LogsTable`). */
  defineExpose({ getScrollContainer: () => scrollRef.value });
</script>

<template>
  <div class="flex flex-col">
    <div v-if="searchable" class="flex flex-col gap-2 pb-3">
      <IconField>
        <InputIcon class="pi pi-search" />
        <InputText
          v-model="search"
          placeholder="Szukaj w wynikach (logger, treść)"
          aria-label="Szukaj w wynikach"
          class="h-11"
          fluid
        />
      </IconField>
      <span class="text-xs text-surface-600 dark:text-surface-400">
        Wyświetlono <b class="font-semibold text-surface-900 dark:text-surface-0">{{ filtered.length }}</b> wpisów
        <slot name="summary" />
      </span>
    </div>

    <div
      ref="scrollRef"
      class="-mx-4 border-t border-surface-200 dark:border-surface-700"
      :class="{ 'overflow-y-auto overscroll-contain': scrollHeight }"
      :style="scrollHeight ? { height: scrollHeight } : undefined"
    >
      <div v-if="loading && !rows.length" class="flex flex-col gap-2 px-4 py-3">
        <Skeleton v-for="n in 6" :key="n" height="3.5rem" />
      </div>
      <div v-else-if="!visible.length" class="flex flex-col items-center gap-2 px-4 py-14 text-center">
        <span class="text-base font-medium text-surface-700 dark:text-surface-200">{{ emptyTitle }}</span>
        <span class="text-sm text-surface-600 dark:text-surface-400">{{ emptyHint }}</span>
      </div>

      <ul v-else class="m-0 list-none p-0">
        <li
          v-for="row in visible"
          :key="row.id"
          class="border-b border-surface-200 dark:border-surface-700"
          :class="row.gap ? 'bg-surface-100 dark:bg-surface-800' : [LOG_LEVEL_STYLES[row.level].row, accentClass(row)]"
        >
          <p v-if="row.gap" class="m-0 px-4 py-3 text-sm italic text-surface-600 dark:text-surface-400">
            {{ row.message }}
          </p>
          <template v-else>
            <button
              type="button"
              class="flex w-full flex-col gap-1 px-4 py-2.5 text-left"
              :aria-expanded="expanded.has(row.id)"
              @click="toggle(row.id)"
            >
              <span class="flex w-full items-center gap-2 text-xs">
                <span class="shrink-0 font-mono text-surface-600 dark:text-surface-400">{{ time(row) }}</span>
                <LogLevelTag :level="row.level" />
                <span class="min-w-0 flex-1 truncate font-mono text-sky-700 dark:text-sky-300">
                  {{ shortLogger(row.logger) }}
                </span>
                <i
                  :class="expanded.has(row.id) ? 'pi pi-chevron-up' : 'pi pi-chevron-down'"
                  class="text-[10px] text-surface-500"
                  aria-hidden="true"
                />
              </span>
              <span
                class="font-mono text-[13px] leading-[18px]"
                :class="[LOG_LEVEL_STYLES[row.level].message, history ? 'line-clamp-2' : 'truncate']"
              >
                {{ firstLine(row.message) }}
              </span>
              <span
                v-if="extraLines(row.message) > 0 && !expanded.has(row.id)"
                class="text-[11px] text-surface-500 dark:text-surface-400"
              >
                +{{ extraLines(row.message) }} linii
              </span>
            </button>

            <div v-if="expanded.has(row.id)" class="flex flex-col gap-2 px-4 pb-3">
              <dl class="m-0 grid grid-cols-[4.5rem_minmax(0,1fr)] gap-x-2 gap-y-1 text-xs">
                <dt class="text-surface-600 dark:text-surface-400">Czas</dt>
                <dd class="m-0 font-mono text-surface-800 dark:text-surface-200">
                  {{ UtilsService.formatDateTimeMs(row.timestamp) }}
                </dd>
                <dt class="text-surface-600 dark:text-surface-400">Wątek</dt>
                <dd class="m-0 break-all font-mono text-surface-800 dark:text-surface-200">{{ row.thread }}</dd>
                <dt class="text-surface-600 dark:text-surface-400">Instancja</dt>
                <dd class="m-0 font-mono text-surface-800 dark:text-surface-200">{{ row.instance ?? '-' }}</dd>
                <dt class="text-surface-600 dark:text-surface-400">Logger</dt>
                <dd class="m-0 break-all font-mono text-surface-800 dark:text-surface-200">{{ row.logger }}</dd>
              </dl>
              <pre
                class="m-0 max-h-64 overflow-auto whitespace-pre-wrap wrap-break-word rounded-md border border-surface-200 bg-surface-0 p-2.5 font-mono text-[11px] leading-4 text-surface-700 dark:border-surface-700 dark:bg-surface-950 dark:text-surface-200"
                >{{ row.message }}</pre>
              <Button
                icon="pi pi-copy"
                label="Kopiuj szczegóły"
                severity="secondary"
                outlined
                class="h-10 self-start"
                @click="copyDetails(row)"
              />
            </div>
          </template>
        </li>
      </ul>
    </div>

    <Button
      v-if="history && remaining > 0"
      :label="`Pokaż więcej (${remaining})`"
      severity="secondary"
      outlined
      class="mt-3 h-11"
      @click="visibleCount += PAGE_SIZE"
    />
  </div>
</template>
