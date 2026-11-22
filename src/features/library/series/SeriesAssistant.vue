<script setup lang="ts">
  import { computed, ref, watch } from 'vue';
  import SeriesAssistantDialog from '@/features/library/series/SeriesAssistantDialog.vue';
  import { hasSupportedSeriesSource } from '@/features/library/series/seriesSource';
  import type { BookQueryIntent } from '@/features/library/catalog/types';
  import type { Series } from '@/features/library/shelf/types';

  /** Pasek asystenta AI nad tomami wybranego cyklu: szybkie pytania bez pisania + okno z wyszukiwaniem zdaniem. */
  const props = defineProps<{
    series: Series;
  }>();

  const dialogRef = ref<InstanceType<typeof SeriesAssistantDialog> | null>(null);
  const dialogVisible = ref(false);

  const hasSupportedSource = computed(() => hasSupportedSeriesSource(props.series));
  const loading = computed(() => dialogRef.value?.loading ?? false);
  const hasResponse = computed(() => !!dialogRef.value?.response);

  const quickQuestions: { intent: BookQueryIntent; label: string; icon: string }[] = [
    { intent: 'SERIES_NEXT', label: 'Następny tom', icon: 'pi pi-forward' },
    { intent: 'SERIES_UNREAD', label: 'Nieprzeczytane', icon: 'pi pi-eye-slash' },
    { intent: 'SERIES_ALL', label: 'Wszystkie tomy', icon: 'pi pi-list' },
  ];

  watch(
    () => props.series.id,
    () => {
      dialogVisible.value = false;
    }
  );
</script>

<template>
  <div
    class="mb-4 flex flex-wrap items-center gap-2 rounded-lg border border-surface-200 bg-surface-0 p-3 dark:border-surface-700 dark:bg-surface-900"
    role="group"
    aria-label="Asystent AI dla cyklu"
  >
    <span class="mr-1 flex items-center gap-2 text-sm font-medium text-surface-700 dark:text-surface-200">
      <i class="pi pi-sparkles text-primary" aria-hidden="true" />
      Zapytaj asystenta:
    </span>
    <Button
      v-for="question in quickQuestions"
      :key="question.intent"
      :label="question.label"
      :icon="question.icon"
      size="small"
      outlined
      :disabled="loading || !hasSupportedSource"
      @click="dialogRef?.askAbout(question.intent)"
    />
    <Button
      label="Własne pytanie…"
      icon="pi pi-comment"
      size="small"
      text
      :disabled="loading"
      @click="dialogVisible = true"
    />
    <Button
      v-if="hasResponse && !dialogVisible"
      label="Pokaż ostatnią odpowiedź"
      icon="pi pi-history"
      size="small"
      text
      severity="secondary"
      @click="dialogVisible = true"
    />
    <p v-if="!hasSupportedSource" class="w-full text-sm text-surface-600 dark:text-surface-400">
      Szybkie pytania wymagają adresu cyklu z lubimyczytac.pl - dodaj go w edycji cyklu.
    </p>
  </div>

  <SeriesAssistantDialog ref="dialogRef" v-model:visible="dialogVisible" :series="series" />
</template>
