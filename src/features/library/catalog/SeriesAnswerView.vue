<script setup lang="ts">
  import { computed } from 'vue';
  import SeriesVolumeItem from '@/features/library/catalog/SeriesVolumeItem.vue';
  import { buildSeriesSentence, getSeriesStatusMessage } from '@/features/library/catalog/bookSearchMessages';
  import type { BookQueryIntent, SeriesAnswer } from '@/features/library/catalog/types';
  import { UtilsService } from '@/service/UtilsService';

  const props = defineProps<{
    intent: BookQueryIntent;
    answer: SeriesAnswer;
    /** Bez nagłówka „Cykl: …” (okno asystenta ma nazwę cyklu w nagłówku). */
    hideTitle?: boolean;
    /** Trwa żądanie (wyszukiwanie albo import) - akcje zablokowane. */
    busy?: boolean;
    importingUrl?: string | null;
  }>();

  const emit = defineEmits<{
    /** Ponów pytanie gotowym zdaniem (wybór cyklu, „pokaż wszystkie”). */
    ask: [sentence: string];
    importUrl: [url: string];
    openBook: [bookId: number];
  }>();

  const statusMessage = computed(() =>
    props.answer.status === 'OK'
      ? null
      : getSeriesStatusMessage(props.answer.status, props.answer.title, props.answer.lastRead)
  );

  /** Backend liczy tom READING jak przeczytany, więc lastRead bywa tomem w trakcie czytania. */
  const lastReadCaption = computed(() =>
    props.answer.lastRead?.status === 'READING' ? 'Teraz czytasz' : 'Ostatnio przeczytana'
  );

  const volumesSummary = computed(() => {
    const count = props.answer.volumes.length;
    const noun = UtilsService.pluralPl(count, 'tom', 'tomy', 'tomów');
    if (props.intent !== 'SERIES_UNREAD') return `${count} ${noun}`;
    return `${count} ${UtilsService.pluralPl(count, 'nieprzeczytany', 'nieprzeczytane', 'nieprzeczytanych')} ${noun}`;
  });

  function askForOption(option: string) {
    emit('ask', buildSeriesSentence(props.intent, option));
  }

  function askForAllVolumes() {
    if (props.answer.title) emit('ask', buildSeriesSentence('SERIES_ALL', props.answer.title));
  }
</script>

<template>
  <section class="flex flex-col gap-3" aria-label="Wynik dla cyklu">
    <h3
      v-if="answer.title && !hideTitle"
      class="wrap-break-word text-base font-medium text-surface-900 dark:text-surface-0"
    >
      Cykl: {{ answer.title }}
    </h3>

    <div
      v-if="statusMessage"
      role="status"
      class="rounded-lg border border-surface-200 bg-surface-0 p-3 text-sm text-surface-700 dark:border-surface-700 dark:bg-surface-950 dark:text-surface-200"
    >
      <p class="flex items-start gap-2">
        <i class="pi pi-info-circle mt-0.5 shrink-0" aria-hidden="true" />
        <span>{{ statusMessage }}</span>
      </p>

      <div v-if="answer.status === 'AMBIGUOUS_SERIES'" class="mt-3 flex flex-wrap gap-2">
        <Button
          v-for="(option, index) in answer.options"
          :key="index"
          :label="option"
          size="small"
          outlined
          :disabled="busy"
          @click="askForOption(option)"
        />
      </div>
      <Button
        v-else-if="answer.status === 'NOT_ORDERED' && answer.title"
        class="mt-3"
        label="Pokaż wszystkie tomy"
        icon="pi pi-list"
        size="small"
        outlined
        :disabled="busy"
        @click="askForAllVolumes"
      />
    </div>

    <SeriesVolumeItem
      v-if="answer.status === 'NO_NEXT_VOLUME' && answer.lastRead"
      :volume="answer.lastRead"
      :caption="lastReadCaption"
      :busy="busy"
      :importing-url="importingUrl"
      @import-url="emit('importUrl', $event)"
      @open-book="emit('openBook', $event)"
    />

    <template v-if="answer.status === 'OK'">
      <template v-if="intent === 'SERIES_NEXT'">
        <SeriesVolumeItem
          v-if="answer.next"
          :volume="answer.next"
          caption="Następny"
          variant="hero"
          :busy="busy"
          :importing-url="importingUrl"
          @import-url="emit('importUrl', $event)"
          @open-book="emit('openBook', $event)"
        />
        <SeriesVolumeItem
          v-if="answer.lastRead"
          :volume="answer.lastRead"
          :caption="lastReadCaption"
          :busy="busy"
          :importing-url="importingUrl"
          @import-url="emit('importUrl', $event)"
          @open-book="emit('openBook', $event)"
        />
        <p v-else class="text-sm text-surface-600 dark:text-surface-400">
          Nie masz jeszcze przeczytanego żadnego tomu tego cyklu.
        </p>
      </template>

      <template v-else>
        <p v-if="answer.volumes.length === 0" class="text-sm text-surface-600 dark:text-surface-400">
          {{ intent === 'SERIES_UNREAD' ? 'Wszystkie tomy przeczytane.' : 'Nie znaleziono tomów tego cyklu.' }}
        </p>
        <!-- Kolejność z backendu; numery bywają zduplikowane, więc kluczem jest indeks. -->
        <p v-if="answer.volumes.length > 0" class="text-sm text-surface-600 dark:text-surface-400">
          {{ volumesSummary }}
        </p>
        <ul v-if="answer.volumes.length > 0" class="flex flex-col divide-y divide-surface-200 dark:divide-surface-800">
          <li v-for="(volume, index) in answer.volumes" :key="index">
            <SeriesVolumeItem
              :volume="volume"
              :busy="busy"
              :importing-url="importingUrl"
              @import-url="emit('importUrl', $event)"
              @open-book="emit('openBook', $event)"
            />
          </li>
        </ul>
      </template>
    </template>
  </section>
</template>
