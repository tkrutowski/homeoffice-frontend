<script setup lang="ts">
  import { computed } from 'vue';
  import type { SeriesVolume } from '@/features/library/catalog/types';
  import { answerVolumeState, VOLUME_STATE_BADGE, VOLUME_STATE_LABELS } from '@/features/library/series/seriesVolumes';

  /**
   * Tom z odpowiedzi o cykl. `hero` - duża karta (następny tom), `row` - wiersz listy (numer, mała okładka,
   * tytuł, etykieta, akcja). Etykiety jak na stronie cyklu (`VOLUME_STATE_*`). Tom z katalogu otwiera kartę
   * książki (`openBook`), tom spoza biblioteki - import do formularza (`importUrl`).
   */
  const props = withDefaults(
    defineProps<{
      volume: SeriesVolume;
      /** Nad tytułem, np. „Następny” / „Ostatnio przeczytana” / „Teraz czytasz”. */
      caption?: string;
      variant?: 'hero' | 'row';
      /** Trwa inne żądanie - akcje zablokowane. */
      busy?: boolean;
      /** Adres aktualnie importowanej książki (spinner na właściwym przycisku). */
      importingUrl?: string | null;
    }>(),
    { caption: undefined, variant: 'row', busy: false, importingUrl: null }
  );

  const emit = defineEmits<{
    importUrl: [url: string];
    openBook: [bookId: number];
  }>();

  const state = computed(() => answerVolumeState(props.volume));
  const isImporting = computed(() => props.volume.url !== null && props.importingUrl === props.volume.url);
  const heroCaption = computed(() =>
    [props.caption, props.volume.number !== null ? `tom ${props.volume.number}` : null].filter(Boolean).join(' · ')
  );

  function openBook() {
    if (props.volume.bookId !== null) emit('openBook', props.volume.bookId);
  }

  function importBook() {
    if (props.volume.url !== null) emit('importUrl', props.volume.url);
  }
</script>

<template>
  <!-- DUŻA KARTA -->
  <article
    v-if="variant === 'hero'"
    class="flex gap-4 rounded-2xl border border-primary bg-primary-50 p-4 md:gap-5 dark:bg-primary-950"
  >
    <img
      v-if="volume.cover"
      :src="volume.cover"
      alt=""
      class="aspect-2/3 w-24 shrink-0 self-start rounded-lg border border-surface-200 object-cover md:w-28 dark:border-surface-700"
    />
    <div
      v-else
      class="flex aspect-2/3 w-24 shrink-0 items-center justify-center self-start rounded-lg border border-dashed border-surface-400 text-surface-500 md:w-28 dark:border-surface-500 dark:text-surface-400"
      aria-hidden="true"
    >
      <i class="pi pi-book text-xl" />
    </div>
    <div class="flex min-w-0 flex-1 flex-col gap-1.5">
      <p v-if="heroCaption" class="text-xs font-bold uppercase tracking-wide text-primary">{{ heroCaption }}</p>
      <h4 class="wrap-break-word text-lg font-bold leading-tight text-surface-900 md:text-xl dark:text-surface-0">
        {{ volume.title }}
      </h4>
      <p v-if="volume.authors" class="truncate text-sm text-surface-600 dark:text-surface-400">{{ volume.authors }}</p>
      <span class="self-start rounded-full px-2.5 py-0.5 text-xs font-semibold" :class="VOLUME_STATE_BADGE[state]">
        {{ VOLUME_STATE_LABELS[state] }}
      </span>
      <div class="mt-auto flex flex-wrap gap-2 pt-2">
        <Button
          v-if="volume.bookId !== null"
          label="Otwórz kartę książki"
          icon="pi pi-book"
          :disabled="busy"
          @click="openBook"
        />
        <Button
          v-else-if="volume.url !== null"
          label="Dodaj do biblioteki"
          icon="pi pi-plus"
          :loading="isImporting"
          :disabled="busy"
          @click="importBook"
        />
      </div>
    </div>
  </article>

  <!-- WIERSZ -->
  <div v-else class="flex min-h-18 items-center gap-3 py-2">
    <span
      class="w-7 shrink-0 text-right text-sm font-bold tabular-nums text-surface-500 dark:text-surface-400"
      :aria-label="volume.number !== null ? `Tom ${volume.number}` : undefined"
    >
      {{ volume.number ?? '–' }}
    </span>
    <img
      v-if="volume.cover"
      :src="volume.cover"
      alt=""
      loading="lazy"
      class="aspect-2/3 w-9 shrink-0 rounded-sm border border-surface-200 object-cover dark:border-surface-700"
    />
    <span
      v-else
      class="aspect-2/3 w-9 shrink-0 rounded-sm border border-dashed border-surface-400 dark:border-surface-500"
      aria-hidden="true"
    />
    <span class="flex min-w-0 flex-1 flex-col gap-1">
      <span v-if="caption" class="text-xs text-surface-600 dark:text-surface-400">{{ caption }}</span>
      <span class="truncate font-semibold text-surface-900 dark:text-surface-0">{{ volume.title }}</span>
      <span class="self-start rounded-full px-2 py-0.5 text-[11px] font-semibold" :class="VOLUME_STATE_BADGE[state]">
        {{ VOLUME_STATE_LABELS[state] }}
      </span>
    </span>
    <Button
      v-if="volume.bookId !== null"
      label="Karta"
      size="small"
      outlined
      severity="secondary"
      class="shrink-0"
      :aria-label="`Karta książki: ${volume.title}`"
      :disabled="busy"
      @click="openBook"
    />
    <Button
      v-else-if="volume.url !== null"
      label="Dodaj"
      icon="pi pi-plus"
      size="small"
      outlined
      class="shrink-0"
      :aria-label="`Dodaj do biblioteki: ${volume.title}`"
      :loading="isImporting"
      :disabled="busy"
      @click="importBook"
    />
  </div>
</template>
