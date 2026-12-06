<script setup lang="ts">
  import { computed, ref, watch } from 'vue';
  import { useMediaQuery } from '@/composables/useMediaQuery';
  import { useRouter } from 'vue-router';
  import moment from 'moment';
  import noCover from '@/assets/images/no_cover.png';
  import { useBookDetails } from '@/features/library/catalog/useBookDetails';
  import { bookEditLocation } from '@/features/library/catalog/bookImportRoute';
  import {
    useAudiobookAvailabilityQuery,
    useBookQuery,
    useBooksInSeriesQuery,
  } from '@/features/library/catalog/queries/useBooksQueries';
  import { useUserbooksByBookIdQuery } from '@/features/library/shelf/queries/useUserbooksQueries';
  import { findBookstore, useBookstoresQuery } from '@/features/library/bookstores/queries/useBookstoresQueries';
  import { hasSupportedSeriesSource, isRealSeries } from '@/features/library/series/seriesSource';
  import SeriesCarouselInfoDialog from '@/features/library/series/SeriesCarouselInfoDialog.vue';
  import ReadNowActions from '@/features/library/shelf/ReadNowActions.vue';
  import DeleteBookConfirm from '@/features/library/catalog/DeleteBookConfirm.vue';
  import type { MenuItem } from 'primevue/menuitem';
  import { ReadingStatus, type Book, type UserBook } from '@/features/library/shelf/types';
  import { TranslationService } from '@/service/TranslationService';

  /**
   * Karta książki - wszystko, co baza wie o książce, tylko do odczytu: dane z katalogu, pozycje na mojej półce,
   * tomy cyklu, dostępność audiobooka (na żądanie). Edycja przez istniejące okna (`ReadNowActions`) i formularz.
   * Otwierana parametrem `?book=<id>` (`useBookDetails`); zamontowana raz w `TheMenuLibrary`.
   * Komputer: panel z prawej; telefon: pełny ekran ze strzałką ←.
   */
  const router = useRouter();
  const { bookId, openBookDetails, closeBookDetails, closeForNavigation } = useBookDetails();

  const visible = computed({
    get: () => bookId.value !== null,
    set: value => {
      if (!value) closeBookDetails();
    },
  });

  const id = computed(() => bookId.value ?? 0);
  const enabled = computed(() => bookId.value !== null);

  const { data: bookData, isLoading: loadingBook } = useBookQuery(id, enabled);
  const book = computed<Book | null>(() => bookData.value ?? null);
  const cover = computed(() => (book.value?.cover ? book.value.cover : noCover));
  const authors = computed(() => (book.value?.authors ?? []).map(a => `${a.firstName} ${a.lastName}`).join(', '));

  const { data: userbooksData } = useUserbooksByBookIdQuery(id, enabled);
  const userbooks = computed<UserBook[]>(() => userbooksData.value ?? []);
  const readNowUserbook = computed(() => userbooks.value.find(ub => ub.readingStatus === ReadingStatus.READ_NOW));

  const { data: bookstoresData } = useBookstoresQuery();

  //
  // CYKL
  //
  const series = computed(() => (isRealSeries(book.value?.series) ? book.value!.series : null));
  const seriesId = computed(() => series.value?.id ?? 0);
  const { data: seriesBooksData } = useBooksInSeriesQuery(
    seriesId,
    computed(() => enabled.value && seriesId.value > 0)
  );
  // Numer tomu to tekst (np. „1.5”) - sortujemy naturalnie, bez parsowania.
  const volumes = computed(() =>
    [...(seriesBooksData.value ?? [])].sort((a, b) =>
      (a.bookInSeriesNo ?? '').localeCompare(b.bookInSeriesNo ?? '', 'pl', { numeric: true })
    )
  );
  const canAskNextInSeries = computed(() => hasSupportedSeriesSource(series.value));
  const showSeriesDialog = ref(false);

  //
  // OPIS / AUDIOBOOK (reset przy zmianie książki)
  //
  const DESCRIPTION_CLAMP_LENGTH = 280;
  const descriptionExpanded = ref(false);
  const checkAudiobook = ref(false);
  watch(bookId, () => {
    descriptionExpanded.value = false;
    checkAudiobook.value = false;
  });

  const {
    data: audiobookData,
    isFetching: checkingAudiobook,
    isError: audiobookError,
  } = useAudiobookAvailabilityQuery(
    id,
    computed(() => enabled.value && checkAudiobook.value)
  );

  //
  // FORMATOWANIE
  //
  const formatDate = (value: Date | null) => (value ? moment(value).format('DD.MM.YYYY') : null);

  function readDates(userbook: UserBook): string {
    const from = formatDate(userbook.readFrom);
    const to = formatDate(userbook.readTo);
    if (from && to) return `${from} – ${to}`;
    if (from) return `od ${from}`;
    if (to) return `do ${to}`;
    return 'bez dat';
  }

  function statusClass(status: ReadingStatus): string {
    if (status === ReadingStatus.READ_NOW) return 'bg-primary text-primary-contrast';
    if (status === ReadingStatus.READ) return 'bg-green-100 text-green-800 dark:bg-green-900/50 dark:text-green-300';
    return 'bg-surface-200 text-surface-800 dark:bg-surface-700 dark:text-surface-100';
  }

  const bookstoreOf = (userbook: UserBook) => findBookstore(bookstoresData.value, userbook.idBookstore);

  //
  // AKCJE
  //
  const actions = ref<InstanceType<typeof ReadNowActions> | null>(null);

  // Telefon: pasek akcji w jednym rzędzie - „Edytuj w katalogu” jako sama ikona, krótsza etykieta „Co dalej?”.
  const isWide = useMediaQuery('(min-width: 768px)');

  // „⋮” w nagłówku: rzadkie akcje na samej książce w katalogu.
  const deleteConfirm = ref<InstanceType<typeof DeleteBookConfirm> | null>(null);
  const moreMenu = ref();
  const moreMenuItems: MenuItem[] = [
    { label: 'Edytuj w katalogu', icon: 'pi pi-pencil', command: () => void editInCatalog() },
    { separator: true },
    {
      label: 'Usuń z katalogu',
      icon: 'pi pi-trash',
      command: () => {
        if (book.value) deleteConfirm.value?.ask(book.value);
      },
    },
  ];

  /** „Tomy cyklu”: komputer - okno z tomami; telefon - strona cyklu (pełny ekran z ←, te same tomy i asystent). */
  async function showSeriesVolumes() {
    if (!series.value) return;
    if (isWide.value) {
      showSeriesDialog.value = true;
      return;
    }
    const seriesId = series.value.id;
    await closeForNavigation();
    void router.push({ name: 'SeriesDetail', params: { id: seriesId } });
  }

  async function editInCatalog() {
    if (!book.value) return;
    const bookIdToEdit = book.value.id;
    const returnTo = await closeForNavigation();
    void router.push(bookEditLocation(bookIdToEdit, returnTo));
  }
</script>

<template>
  <!-- Poza Drawer: okna akcji (np. propozycja następnego tomu) mają przetrwać zamknięcie karty. -->
  <ReadNowActions ref="actions" />
  <SeriesCarouselInfoDialog v-if="series" v-model:visible="showSeriesDialog" :series="series" />
  <DeleteBookConfirm ref="deleteConfirm" @deleted="closeBookDetails" />

  <Drawer
    v-model:visible="visible"
    position="right"
    :pt="{
      root: { class: 'w-full! md:w-[38.75rem]!' },
      header: { class: 'border-b border-surface-200 py-2! pl-2! md:pl-6! dark:border-surface-700' },
      content: { class: 'p-0!' },
      pcCloseButton: { root: { class: 'max-md:hidden!' } },
    }"
  >
    <template #header>
      <div class="flex flex-1 items-center gap-1">
        <Button
          icon="pi pi-arrow-left"
          text
          rounded
          severity="secondary"
          class="h-11 w-11 md:hidden"
          aria-label="Wstecz"
          @click="visible = false"
        />
        <span class="text-xs font-semibold uppercase tracking-widest text-surface-600 dark:text-surface-400">
          Karta książki
        </span>
        <Button
          v-if="book"
          icon="pi pi-ellipsis-v"
          text
          rounded
          severity="secondary"
          class="ml-auto h-11 w-11 md:h-10 md:w-10"
          aria-label="Więcej akcji"
          aria-haspopup="true"
          @click="moreMenu?.toggle($event)"
        />
        <Menu ref="moreMenu" :model="moreMenuItems" popup />
      </div>
    </template>

    <div v-if="loadingBook" class="flex items-center gap-3 p-6 text-surface-600 dark:text-surface-400">
      <i class="pi pi-spin pi-spinner" aria-hidden="true" /> Wczytywanie…
    </div>
    <div v-else-if="!book" class="p-6 text-surface-600 dark:text-surface-400">Nie znaleziono książki.</div>

    <div v-else class="flex min-h-full flex-col">
      <div class="flex flex-1 flex-col gap-7 p-5 md:p-6">
        <!-- NAGŁÓWEK -->
        <section class="flex gap-5">
          <img
            :src="cover"
            alt=""
            class="h-42 w-28 shrink-0 rounded-lg border border-surface-200 object-cover md:h-56 md:w-37.5 dark:border-surface-700"
          />
          <div class="flex min-w-0 flex-1 flex-col gap-2.5">
            <h2 class="text-xl font-bold leading-tight text-surface-900 md:text-[1.75rem] dark:text-surface-0">
              {{ book.title }}
            </h2>
            <p class="text-base text-surface-700 dark:text-surface-200">{{ authors }}</p>
            <div v-if="book.categories?.length" class="flex flex-wrap gap-1.5">
              <span
                v-for="category in book.categories"
                :key="category.id"
                class="rounded-full bg-surface-100 px-2.5 py-1 text-xs text-surface-700 dark:bg-surface-800 dark:text-surface-200"
              >
                {{ category.name }}
              </span>
            </div>
            <div
              v-if="series"
              class="mt-1 flex items-center gap-3 rounded-xl border border-surface-200 bg-surface-50 px-3 py-2.5 dark:border-surface-700 dark:bg-surface-900"
            >
              <span class="flex min-w-0 flex-1 flex-col">
                <span class="text-xs text-surface-600 dark:text-surface-400">Cykl</span>
                <span class="truncate font-semibold text-surface-900 dark:text-surface-0">
                  {{ series.title }}<template v-if="book.bookInSeriesNo"> · tom {{ book.bookInSeriesNo }}</template>
                </span>
              </span>
              <Button
                label="Tomy cyklu"
                size="small"
                outlined
                severity="secondary"
                :icon="isWide ? undefined : 'pi pi-angle-right'"
                icon-pos="right"
                @click="showSeriesVolumes"
              />
            </div>
          </div>
        </section>

        <!-- OPIS -->
        <section v-if="book.description" class="flex flex-col gap-2">
          <h3 class="font-bold text-surface-900 dark:text-surface-0">Opis</h3>
          <p
            class="whitespace-pre-line text-sm leading-relaxed text-surface-600 dark:text-surface-400"
            :class="{ 'line-clamp-4': !descriptionExpanded }"
          >
            {{ book.description }}
          </p>
          <button
            v-if="book.description.length > DESCRIPTION_CLAMP_LENGTH"
            type="button"
            class="self-start py-1 text-sm font-semibold text-primary"
            @click="descriptionExpanded = !descriptionExpanded"
          >
            {{ descriptionExpanded ? 'Pokaż mniej' : 'Pokaż więcej' }}
          </button>
        </section>

        <!-- NA MOJEJ PÓŁCE -->
        <section class="flex flex-col gap-2.5">
          <div class="flex items-center justify-between">
            <h3 class="font-bold text-surface-900 dark:text-surface-0">
              Na mojej półce
              <span class="font-medium text-surface-600 dark:text-surface-400">{{ userbooks.length }}</span>
            </h3>
            <Button label="Dodaj wydanie" icon="pi pi-plus" size="small" text @click="actions?.addToShelf(book.id)" />
          </div>
          <p v-if="userbooks.length === 0" class="text-sm text-surface-600 dark:text-surface-400">
            Tej książki nie ma jeszcze na półce.
          </p>
          <article
            v-for="ub in userbooks"
            :key="ub.id"
            class="flex gap-3 rounded-xl border border-surface-200 bg-surface-0 px-4 py-3 dark:border-surface-700 dark:bg-surface-900"
          >
            <div class="flex min-w-0 flex-1 flex-col gap-1.5">
              <div class="flex flex-wrap items-center gap-1.5">
                <span class="text-sm font-semibold text-surface-900 dark:text-surface-0">
                  {{ TranslationService.translateEnum('EditionType', ub.editionType) }}
                </span>
                <span class="rounded-full px-2 py-0.5 text-xs font-semibold" :class="statusClass(ub.readingStatus)">
                  {{ TranslationService.translateEnum('ReadingStatus', ub.readingStatus) }}
                </span>
                <span
                  class="rounded-full bg-surface-100 px-2 py-0.5 text-xs text-surface-700 dark:bg-surface-800 dark:text-surface-200"
                >
                  {{ TranslationService.translateEnum('OwnershipStatus', ub.ownershipStatus) }}
                </span>
              </div>
              <p class="text-sm text-surface-600 dark:text-surface-400">
                {{ readDates(ub) }}
                <template v-if="bookstoreOf(ub)">
                  ·
                  <a
                    v-if="bookstoreOf(ub)?.url"
                    :href="bookstoreOf(ub)!.url"
                    target="_blank"
                    rel="noopener noreferrer"
                    class="text-primary hover:underline"
                    >{{ bookstoreOf(ub)?.name }}</a
                  >
                  <template v-else>{{ bookstoreOf(ub)?.name }}</template>
                </template>
              </p>
              <p v-if="ub.info" class="text-sm italic text-surface-700 dark:text-surface-300">{{ ub.info }}</p>
            </div>
            <Button
              icon="pi pi-pencil"
              outlined
              severity="secondary"
              class="h-10 w-10 shrink-0"
              aria-label="Edytuj pozycję na półce"
              @click="actions?.edit(ub)"
            />
          </article>
        </section>

        <!-- TOMY CYKLU -->
        <section v-if="series && volumes.length > 1" class="flex flex-col gap-2.5">
          <h3 class="font-bold text-surface-900 dark:text-surface-0">W cyklu {{ series.title }}</h3>
          <div class="-mx-5 flex gap-3 overflow-x-auto px-5 pb-1 md:-mx-6 md:px-6">
            <button
              v-for="volume in volumes"
              :key="volume.id"
              type="button"
              class="flex w-18 shrink-0 flex-col gap-1 text-left"
              :aria-current="volume.id === book.id ? 'true' : undefined"
              :aria-label="`${volume.title}, tom ${volume.bookInSeriesNo}`"
              @click="openBookDetails(volume.id)"
            >
              <img
                :src="volume.cover || noCover"
                alt=""
                class="h-27 w-18 rounded-md object-cover"
                :class="
                  volume.id === book.id
                    ? 'ring-2 ring-primary'
                    : 'border border-surface-200 opacity-80 hover:opacity-100 dark:border-surface-700'
                "
              />
              <span class="text-xs font-semibold text-surface-900 dark:text-surface-0">
                tom {{ volume.bookInSeriesNo || '?' }}
              </span>
            </button>
          </div>
        </section>

        <!-- AUDIOBOOK -->
        <section class="flex flex-col gap-2.5">
          <div class="flex items-center justify-between">
            <h3 class="font-bold text-surface-900 dark:text-surface-0">Audiobook</h3>
            <Button
              v-if="!checkAudiobook"
              label="Sprawdź dostępność"
              size="small"
              outlined
              severity="secondary"
              @click="checkAudiobook = true"
            />
          </div>
          <p v-if="!checkAudiobook" class="text-sm text-surface-600 dark:text-surface-400">
            Sprawdzane na żądanie w księgarniach z listy.
          </p>
          <p
            v-else-if="checkingAudiobook"
            class="flex items-center gap-2 text-sm text-surface-600 dark:text-surface-400"
          >
            <i class="pi pi-spin pi-spinner" aria-hidden="true" /> Sprawdzam…
          </p>
          <p v-else-if="audiobookError || !audiobookData" class="text-sm text-red-600 dark:text-red-400">
            Nie udało się sprawdzić dostępności.
          </p>
          <ul v-else class="flex flex-col gap-1.5">
            <li
              v-for="result in audiobookData.results"
              :key="result.bookstoreId"
              class="flex items-center gap-2 text-sm text-surface-700 dark:text-surface-200"
            >
              <i
                :class="
                  result.available ? 'pi pi-check text-green-600 dark:text-green-400' : 'pi pi-times text-surface-500'
                "
                aria-hidden="true"
              />
              <a
                v-if="result.available && result.url"
                :href="result.url"
                target="_blank"
                rel="noopener noreferrer"
                class="text-primary hover:underline"
                >{{ result.platformName }}</a
              >
              <span v-else>{{ result.platformName }}</span>
              <span class="text-surface-600 dark:text-surface-400">
                {{ result.error ? '– błąd sprawdzania' : result.available ? '– dostępny' : '– brak' }}
              </span>
            </li>
          </ul>
        </section>
      </div>

      <!-- PASEK AKCJI -->
      <div
        class="sticky bottom-0 flex gap-2 border-t border-surface-200 bg-surface-0 px-5 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] md:px-6 dark:border-surface-700 dark:bg-surface-900"
      >
        <Button
          :label="isWide ? 'Edytuj w katalogu' : undefined"
          icon="pi pi-pencil"
          outlined
          severity="secondary"
          class="shrink-0"
          :aria-label="isWide ? undefined : 'Edytuj w katalogu'"
          :title="isWide ? undefined : 'Edytuj w katalogu'"
          @click="editInCatalog"
        />
        <Button
          v-if="series && canAskNextInSeries"
          :label="isWide ? 'Co dalej w cyklu?' : 'Co dalej?'"
          icon="pi pi-sparkles"
          outlined
          class="max-md:min-w-0 max-md:flex-1"
          @click="actions?.askAboutSeries(series)"
        />
        <Button
          v-if="readNowUserbook"
          label="Przeczytana"
          icon="pi pi-check"
          class="max-md:min-w-0 max-md:flex-1 md:ml-auto"
          :loading="actions?.markingId === readNowUserbook.id"
          @click="actions?.markAsRead(readNowUserbook)"
        />
      </div>
    </div>
  </Drawer>
</template>
