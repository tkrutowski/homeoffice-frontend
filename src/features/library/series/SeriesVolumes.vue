<script setup lang="ts">
  import { computed, ref } from 'vue';
  import { useRouter } from 'vue-router';
  import { useToast } from 'primevue/usetoast';
  import noCover from '@/assets/images/no_cover.png';
  import type { Book } from '@/features/library/catalog/types';
  import type { Series, SeriesNewVolume } from '@/features/library/series/types';
  import { useBooksInSeriesQuery } from '@/features/library/catalog/queries/useBooksQueries';
  import { useSeriesNewVolumesQuery } from '@/features/library/series/queries/useSeriesQueries';
  import { useDismissSeriesNewVolumeMutation } from '@/features/library/series/queries/useSeriesMutations';
  import { useBookDetails } from '@/features/library/catalog/useBookDetails';
  import { bookImportLocation } from '@/features/library/catalog/bookImportRoute';
  import ReadNowActions from '@/features/library/shelf/ReadNowActions.vue';
  import { UtilsService } from '@/service/UtilsService';
  import {
    compareVolumeNo,
    VOLUME_STATE_BADGE,
    VOLUME_STATE_LABELS,
    VOLUME_STATE_SEGMENT,
    volumeState,
    type VolumeState,
  } from '@/features/library/series/seriesVolumes';

  /**
   * Tomy cyklu: pasek postępu (segment na tom) i siatka okładek (telefon: lista). Książki z katalogu mają stan
   * z `Book.shelfStatus` (`GET /book/series/{id}`), nowe tomy ze źródła - z `GET /series/{id}/new-volumes`
   * (zapamiętane przy sprawdzaniu; „Do katalogu” = import w formularzu, „Ukryj” = nie liczy się do „nowe”).
   */
  const props = defineProps<{
    series: Series;
  }>();

  const router = useRouter();
  const toast = useToast();
  const { openBookDetails, closeForNavigation } = useBookDetails();

  const seriesId = computed(() => props.series.id);
  const { data: booksData, isLoading } = useBooksInSeriesQuery(seriesId);
  const { data: newVolumesData } = useSeriesNewVolumesQuery(seriesId);

  type Item =
    | { key: string; state: VolumeState; no: string; title: string; cover: string | null; book: Book; volume?: never }
    | {
        key: string;
        state: 'new';
        no: string;
        title: string;
        cover: string | null;
        volume: SeriesNewVolume;
        book?: never;
      };

  const items = computed<Item[]>(() => {
    const books: Item[] = (booksData.value ?? []).map(book => ({
      key: `b${book.id}`,
      state: volumeState(book),
      no: book.bookInSeriesNo ?? '',
      title: book.title,
      cover: book.cover || null,
      book,
    }));
    const fresh: Item[] = (newVolumesData.value ?? []).map(volume => ({
      key: `n${volume.id}`,
      state: 'new' as const,
      no: volume.bookInSeriesNo ?? '',
      title: volume.title,
      cover: volume.cover,
      volume,
    }));
    return [...books, ...fresh].sort((a, b) => compareVolumeNo(a.no, b.no) || a.title.localeCompare(b.title, 'pl'));
  });

  const readCount = computed(() => items.value.filter(item => item.state === 'read').length);
  const inCatalogCount = computed(() => items.value.filter(item => item.state !== 'new').length);
  const newCount = computed(() => items.value.length - inCatalogCount.value);
  const progressLabel = computed(() => {
    const parts = [`przeczytane ${readCount.value} z ${inCatalogCount.value}`];
    const reading = items.value.filter(item => item.state === 'reading');
    if (reading.length) parts.push(`czytasz ${reading.map(item => `tom ${item.no || '?'}`).join(', ')}`);
    if (newCount.value) {
      parts.push(
        `${newCount.value} ${UtilsService.pluralPl(newCount.value, 'nowy', 'nowe', 'nowych')} spoza biblioteki`
      );
    }
    return parts.join(' · ');
  });

  //
  // AKCJE
  //
  const actions = ref<InstanceType<typeof ReadNowActions> | null>(null);

  /** Nowy tom do katalogu: formularz książki z importem z adresu i powrotem tutaj. */
  async function addToCatalog(volume: SeriesNewVolume) {
    const returnTo = await closeForNavigation();
    void router.push(bookImportLocation(volume.url, { editionType: null, ownershipStatus: null }, returnTo));
  }

  const { mutate: dismissVolume, isPending: dismissing } = useDismissSeriesNewVolumeMutation();
  function dismiss(volume: SeriesNewVolume) {
    dismissVolume(
      { seriesId: seriesId.value, volumeId: volume.id },
      {
        onError: error =>
          toast.add({
            severity: 'error',
            summary: 'Błąd',
            detail: UtilsService.getApiErrorMessage(error, `Nie udało się ukryć tomu: ${volume.title}`),
            life: 5000,
          }),
      }
    );
  }

  function open(item: Item) {
    if (item.book) openBookDetails(item.book.id);
    else if (item.volume) window.open(item.volume.url, '_blank', 'noopener');
  }
</script>

<template>
  <ReadNowActions ref="actions" />

  <div class="flex flex-col gap-5">
    <!-- POSTĘP -->
    <section
      v-if="items.length"
      aria-label="Postęp w cyklu"
      class="flex flex-col gap-2.5 rounded-2xl border border-surface-200 bg-surface-0 p-4 dark:border-surface-800 dark:bg-surface-900"
    >
      <p class="text-sm text-surface-700 dark:text-surface-200">
        <span class="font-bold text-surface-900 dark:text-surface-0">Postęp</span> · {{ progressLabel }}
      </p>
      <div class="flex gap-1" aria-hidden="true">
        <span
          v-for="item in items"
          :key="item.key"
          class="h-2 min-w-0 flex-1 rounded-full"
          :class="VOLUME_STATE_SEGMENT[item.state]"
        />
      </div>
    </section>

    <p v-if="isLoading" class="text-surface-600 dark:text-surface-400">Wczytywanie tomów…</p>
    <p v-else-if="!items.length" class="text-surface-600 dark:text-surface-400">
      W katalogu nie ma jeszcze książek z tego cyklu. Sprawdź nowe tomy w źródle cyklu.
    </p>

    <!-- TOMY: telefon lista, od md siatka okładek -->
    <ul
      v-else
      class="-mx-4 flex flex-col md:mx-0 md:grid md:grid-cols-[repeat(auto-fill,minmax(9.5rem,1fr))] md:gap-x-4 md:gap-y-5"
    >
      <li
        v-for="item in items"
        :key="item.key"
        class="flex items-center gap-3 border-b border-surface-200 py-2.5 pl-4 pr-2 md:flex-col md:items-stretch md:gap-1.5 md:border-0 md:p-0 dark:border-surface-800"
      >
        <button
          type="button"
          class="relative shrink-0"
          :class="{ 'opacity-75': item.volume }"
          :aria-label="
            item.book ? `Karta książki: ${item.title}` : `Strona tomu w ${item.volume?.source}: ${item.title}`
          "
          @click="open(item)"
        >
          <img
            :src="item.cover || noCover"
            alt=""
            loading="lazy"
            class="h-16.5 w-11 rounded-md object-cover md:aspect-[2/3] md:h-auto md:w-full md:rounded-lg"
            :class="
              item.book
                ? 'border border-surface-200 dark:border-surface-700'
                : 'border border-dashed border-surface-400 dark:border-surface-500'
            "
          />
          <span
            class="absolute left-1.5 top-1.5 hidden rounded-md px-1.5 py-0.5 text-[11px] font-bold md:block"
            :class="VOLUME_STATE_BADGE[item.state]"
          >
            {{ VOLUME_STATE_LABELS[item.state] }}
          </span>
        </button>
        <div class="flex min-w-0 flex-1 flex-col gap-0.5">
          <span class="text-[11px] font-bold uppercase tracking-wide text-surface-500 dark:text-surface-400">
            Tom {{ item.no || '?' }}
            <template v-if="item.volume"> · {{ item.volume.source }}</template>
          </span>
          <button
            type="button"
            class="line-clamp-2 text-left text-[15px] font-semibold leading-snug text-surface-900 hover:underline md:text-sm dark:text-surface-0"
            @click="open(item)"
          >
            {{ item.title }}
          </button>
          <span
            class="mt-0.5 self-start rounded-md px-1.5 py-0.5 text-[11px] font-bold md:hidden"
            :class="VOLUME_STATE_BADGE[item.state]"
          >
            {{ VOLUME_STATE_LABELS[item.state] }}
          </span>
        </div>

        <!-- Książka z katalogu, której nie ma na półce -->
        <template v-if="item.book && item.state === 'catalog'">
          <Button
            icon="pi pi-plus"
            text
            rounded
            class="h-11 w-11 shrink-0 md:hidden"
            aria-label="Dodaj na półkę"
            @click="actions?.addToShelf(item.book.id)"
          />
          <Button
            label="Na półkę"
            icon="pi pi-plus"
            outlined
            size="small"
            class="mt-1 hidden md:inline-flex"
            @click="actions?.addToShelf(item.book.id)"
          />
        </template>

        <!-- Nowy tom spoza biblioteki -->
        <template v-else-if="item.volume">
          <div class="flex shrink-0 items-center md:hidden">
            <Button
              icon="pi pi-eye-slash"
              text
              rounded
              severity="secondary"
              class="h-11 w-11"
              aria-label="Ukryj ten tom"
              title="Ukryj (np. inne wydanie) - nie będzie liczony do „nowe”"
              :disabled="dismissing"
              @click="dismiss(item.volume)"
            />
            <Button
              icon="pi pi-plus"
              text
              rounded
              class="h-11 w-11"
              aria-label="Dodaj do katalogu"
              @click="addToCatalog(item.volume)"
            />
          </div>
          <div class="mt-1 hidden gap-1 md:flex">
            <Button
              label="Do katalogu"
              icon="pi pi-plus"
              outlined
              size="small"
              class="min-w-0 flex-1"
              @click="addToCatalog(item.volume)"
            />
            <Button
              icon="pi pi-eye-slash"
              outlined
              severity="secondary"
              size="small"
              aria-label="Ukryj ten tom"
              title="Ukryj (np. inne wydanie) - nie będzie liczony do „nowe”"
              :disabled="dismissing"
              @click="dismiss(item.volume)"
            />
          </div>
        </template>
      </li>
    </ul>
  </div>
</template>
