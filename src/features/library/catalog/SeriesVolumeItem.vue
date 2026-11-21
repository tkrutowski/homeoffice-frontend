<script setup lang="ts">
  import { computed } from 'vue';
  import { SERIES_VOLUME_STATUS_STYLES } from '@/features/library/catalog/seriesVolumeStatusStyles';
  import type { SeriesVolume } from '@/features/library/catalog/types';

  const props = defineProps<{
    volume: SeriesVolume;
    /** Nagłówek nad tytułem, np. „Następna” / „Ostatnio przeczytana” / „Teraz czytasz”. */
    caption?: string;
    highlighted?: boolean;
    /** Trwa inne żądanie - akcje zablokowane. */
    busy?: boolean;
    /** Adres aktualnie importowanej książki (spinner na właściwym przycisku). */
    importingUrl?: string | null;
  }>();

  const emit = defineEmits<{
    importUrl: [url: string];
    openBook: [bookId: number];
  }>();

  const statusStyle = computed(() => SERIES_VOLUME_STATUS_STYLES[props.volume.status]);
  const isImporting = computed(() => props.volume.url !== null && props.importingUrl === props.volume.url);

  function openBook() {
    if (props.volume.bookId !== null) emit('openBook', props.volume.bookId);
  }

  function importBook() {
    if (props.volume.url !== null) emit('importUrl', props.volume.url);
  }
</script>

<template>
  <div
    class="flex gap-3 rounded-lg border p-3"
    :class="
      highlighted
        ? 'border-primary bg-primary-50 dark:bg-primary-950'
        : 'border-surface-200 bg-surface-0 dark:border-surface-700 dark:bg-surface-950'
    "
  >
    <img
      v-if="volume.cover"
      :src="volume.cover"
      alt=""
      loading="lazy"
      class="h-20 w-14 shrink-0 rounded-sm object-cover"
    />
    <div
      v-else
      class="flex h-20 w-14 shrink-0 items-center justify-center rounded-sm bg-surface-200 text-surface-500 dark:bg-surface-800 dark:text-surface-400"
      aria-hidden="true"
    >
      <i class="pi pi-book" />
    </div>

    <div class="flex min-w-0 flex-1 flex-col gap-1">
      <p v-if="caption" class="text-xs font-medium uppercase tracking-wide text-surface-600 dark:text-surface-400">
        {{ caption }}
      </p>
      <p class="wrap-break-word font-medium text-surface-900 dark:text-surface-0">
        <span v-if="volume.number !== null">Tom {{ volume.number }}: </span>{{ volume.title }}
      </p>
      <p v-if="volume.authors" class="wrap-break-word text-sm text-surface-600 dark:text-surface-400">
        {{ volume.authors }}
      </p>

      <div class="mt-1 flex flex-wrap items-center gap-2">
        <Tag
          unstyled
          :value="statusStyle.label"
          :icon="statusStyle.icon"
          :pt="{
            root: {
              class: ['inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-medium', statusStyle.badge],
            },
            icon: { class: 'text-xs' },
          }"
        />
      </div>

      <div v-if="volume.bookId !== null || volume.url !== null" class="mt-2 flex flex-wrap gap-2">
        <Button
          v-if="volume.bookId !== null"
          label="Otwórz w bibliotece"
          icon="pi pi-external-link"
          size="small"
          severity="secondary"
          outlined
          :disabled="busy"
          @click="openBook"
        />
        <Button
          v-else
          label="Dodaj do biblioteki"
          icon="pi pi-plus"
          size="small"
          outlined
          :loading="isImporting"
          :disabled="busy"
          @click="importBook"
        />
      </div>
    </div>
  </div>
</template>
