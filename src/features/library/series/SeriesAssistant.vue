<script setup lang="ts">
  import { computed, ref, watch } from 'vue';
  import SeriesAssistantDialog from '@/features/library/series/SeriesAssistantDialog.vue';
  import { hasSupportedSeriesSource } from '@/features/library/series/seriesSource';
  import type { BookQueryIntent } from '@/features/library/catalog/types';
  import type { Series } from '@/features/library/shelf/types';

  /**
   * Pasek „✦ Zapytaj o cykl” na stronie cyklu: trzy szybkie pytania otwierają okno asystenta na właściwej zakładce
   * (okno pamięta odpowiedzi, własne pytanie jest w oknie). Bez adresu lubimyczytac.pl - samo otwarcie okna.
   */
  const props = defineProps<{
    series: Series;
  }>();

  const dialogRef = ref<InstanceType<typeof SeriesAssistantDialog> | null>(null);
  const dialogVisible = ref(false);

  const hasSupportedSource = computed(() => hasSupportedSeriesSource(props.series));
  const loading = computed(() => dialogRef.value?.loading ?? false);

  const quickQuestions: { intent: BookQueryIntent; label: string }[] = [
    { intent: 'SERIES_NEXT', label: 'Następny tom' },
    { intent: 'SERIES_UNREAD', label: 'Nieprzeczytane' },
    { intent: 'SERIES_ALL', label: 'Wszystkie tomy' },
  ];

  watch(
    () => props.series.id,
    () => {
      dialogVisible.value = false;
    }
  );
</script>

<template>
  <div class="mb-4 flex flex-wrap items-center gap-2" role="group" aria-label="Zapytaj o cykl">
    <span class="mr-1 text-sm font-semibold text-surface-700 dark:text-surface-200">
      <span class="text-primary" aria-hidden="true">✦</span> Zapytaj o cykl
    </span>
    <template v-if="hasSupportedSource">
      <Button
        v-for="question in quickQuestions"
        :key="question.intent"
        :label="question.label"
        size="small"
        outlined
        rounded
        :disabled="loading"
        @click="dialogRef?.askAbout(question.intent)"
      />
    </template>
    <Button
      v-else
      label="Zadaj pytanie"
      size="small"
      outlined
      rounded
      title="Szybkie pytania wymagają adresu cyklu z lubimyczytac.pl"
      @click="dialogVisible = true"
    />
  </div>

  <SeriesAssistantDialog ref="dialogRef" v-model:visible="dialogVisible" :series="series" />
</template>
