<script setup lang="ts">
  import { useRouter } from 'vue-router';
  import type { Series } from '@/features/library/series/types';
  import SeriesVolumes from '@/features/library/series/SeriesVolumes.vue';
  import { useBookDetails } from '@/features/library/catalog/useBookDetails';

  /** „Tomy cyklu” z karty książki / tablicy / autorów: tomy i postęp w oknie, link do pełnej strony cyklu. */
  const visible = defineModel<boolean>('visible', { default: false });
  const props = defineProps<{
    series: Series;
  }>();

  const router = useRouter();
  const { closeForNavigation } = useBookDetails();

  async function openSeriesPage() {
    visible.value = false;
    await closeForNavigation();
    void router.push({ name: 'SeriesDetail', params: { id: props.series.id } });
  }
</script>

<template>
  <Dialog
    v-model:visible="visible"
    modal
    :header="series.title"
    :draggable="false"
    :pt="{
      root: { class: 'w-[calc(100vw-1rem)] max-w-5xl max-md:h-[calc(100dvh-1rem)] max-md:max-h-none' },
      content: { class: 'max-md:px-0!' },
    }"
  >
    <div class="md:px-1">
      <SeriesVolumes :series="series" />
    </div>
    <template #footer>
      <Button label="Otwórz stronę cyklu" icon="pi pi-arrow-right" icon-pos="right" text @click="openSeriesPage" />
    </template>
  </Dialog>
</template>
