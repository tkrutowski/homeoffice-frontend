<script setup lang="ts">
  import LogLevelFilter from '@/features/admin/logs/components/LogLevelFilter.vue';
  import { HISTORY_LIMITS, KNOWN_INSTANCES, type LogLevel, type QuickRange } from '@/features/admin/logs/types';

  /**
   * Filtry historii logów na telefonie (Drawer od dołu): szybkie zakresy, Od / Do, poziomy, instancja, limit.
   * Wartości robocze należą do `LogsHistoryTab` (v-model) - „Pobierz logi” je zatwierdza i zamyka arkusz.
   */
  const visible = defineModel<boolean>('visible', { default: false });
  const dateFrom = defineModel<Date>('dateFrom', { required: true });
  const dateTo = defineModel<Date>('dateTo', { required: true });
  const levels = defineModel<LogLevel[]>('levels', { required: true });
  const instance = defineModel<string | null>('instance', { required: true });
  const limit = defineModel<number>('limit', { required: true });

  defineProps<{
    activeRange: QuickRange | null;
    levelCounts: Partial<Record<LogLevel, number>>;
    rangeError: string | null;
    loading: boolean;
  }>();
  const emit = defineEmits<{ (e: 'fetch'): void; (e: 'quick', range: QuickRange): void; (e: 'clear'): void }>();

  const QUICK: { value: QuickRange; label: string }[] = [
    { value: 'today', label: 'Dziś' },
    { value: 'hour', label: 'Godzina' },
    { value: 'week', label: '7 dni' },
  ];

  const labelClass = 'text-xs font-medium text-surface-600 dark:text-surface-400';
</script>

<template>
  <Drawer
    v-model:visible="visible"
    position="bottom"
    header="Filtry"
    :pt="{
      root: { class: 'h-auto! max-h-[90dvh] rounded-t-2xl' },
      content: { class: 'flex flex-col gap-4 pb-0!' },
      footer: { class: 'pb-[calc(1rem+env(safe-area-inset-bottom))]!' },
    }"
  >
    <template #header>
      <div class="flex w-full items-center justify-between gap-2">
        <b class="text-lg text-surface-900 dark:text-surface-0">Filtry</b>
        <Button label="Wyczyść" text size="small" @click="emit('clear')" />
      </div>
    </template>

    <section class="flex flex-col gap-2" aria-labelledby="logs-range-label">
      <span id="logs-range-label" class="text-sm font-semibold text-surface-800 dark:text-surface-200">Zakres</span>
      <div class="grid grid-cols-3 gap-1.5">
        <Button
          v-for="range in QUICK"
          :key="range.value"
          :label="range.label"
          :outlined="activeRange !== range.value"
          :severity="activeRange === range.value ? undefined : 'secondary'"
          class="h-10"
          @click="emit('quick', range.value)"
        />
      </div>
      <div class="grid grid-cols-2 gap-2">
        <div class="flex flex-col gap-1">
          <label for="logs-sheet-from" :class="labelClass">Od</label>
          <DatePicker
            v-model="dateFrom"
            input-id="logs-sheet-from"
            show-time
            hour-format="24"
            date-format="dd.mm"
            touch-ui
            fluid
          />
        </div>
        <div class="flex flex-col gap-1">
          <label for="logs-sheet-to" :class="labelClass">Do (wyłącznie)</label>
          <DatePicker
            v-model="dateTo"
            input-id="logs-sheet-to"
            show-time
            hour-format="24"
            date-format="dd.mm"
            touch-ui
            fluid
          />
        </div>
      </div>
      <span v-if="rangeError" class="text-xs text-red-600 dark:text-red-400" role="alert">{{ rangeError }}</span>
      <span v-else class="text-xs text-surface-600 dark:text-surface-400">Najwyżej 7 dni.</span>
    </section>

    <section class="flex flex-col gap-2" aria-labelledby="logs-level-label">
      <span id="logs-level-label" class="text-sm font-semibold text-surface-800 dark:text-surface-200">Poziom</span>
      <LogLevelFilter v-model="levels" :counts="levelCounts" hide-label />
    </section>

    <div class="grid grid-cols-[minmax(0,1fr)_7.5rem] gap-2">
      <div class="flex flex-col gap-1">
        <label for="logs-sheet-instance" :class="labelClass">Instancja</label>
        <Select
          v-model="instance"
          input-id="logs-sheet-instance"
          :options="[...KNOWN_INSTANCES]"
          editable
          show-clear
          placeholder="Wszystkie"
          fluid
        />
      </div>
      <div class="flex flex-col gap-1">
        <label for="logs-sheet-limit" :class="labelClass">Limit</label>
        <Select v-model="limit" input-id="logs-sheet-limit" :options="[...HISTORY_LIMITS]" fluid />
      </div>
    </div>

    <template #footer>
      <Button
        label="Pobierz logi"
        icon="pi pi-refresh"
        class="h-12 w-full text-base font-bold"
        :loading="loading"
        :disabled="!!rangeError"
        @click="emit('fetch')"
      />
    </template>
  </Drawer>
</template>
