<script setup lang="ts">
  import TheMenuLibrary from '@/features/library/_shared/TheMenuLibrary.vue';
  import MainPageShell from '@/components/layout/MainPageShell.vue';
  import { UtilsService } from '@/service/UtilsService';
  import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
  import moment from 'moment';
  import { seriesWithNewBooks, useSeriesListQuery } from '@/features/library/series/queries/useSeriesQueries';
  import { useUserbooksByStatusAndYearQuery } from '@/features/library/shelf/queries/useUserbooksQueries';
  import SeriesCarousel from '@/features/library/series/SeriesCarusel.vue';
  import LibraryAskDialog from '@/features/library/home/LibraryAskDialog.vue';
  import { isSpeechRecognitionSupported } from '@/composables/useSpeechRecognition';
  import { CameraIcon, MicrophoneIcon } from '@heroicons/vue/24/outline';
  import type { Series } from '@/features/library/series/types';
  import { ReadingStatus } from '@/features/library/shelf/types';
  import ReadNowCard from '@/features/library/shelf/ReadNowCard.vue';
  import ReadNowActions from '@/features/library/shelf/ReadNowActions.vue';
  import RecentlyReadStrip from '@/features/library/shelf/RecentlyReadStrip.vue';
  import ReadNowFeatured from '@/features/library/home/ReadNowFeatured.vue';
  import YearSummaryCard from '@/features/library/home/YearSummaryCard.vue';

  UtilsService.getTypesForLibrary();

  const { data: seriesListData } = useSeriesListQuery();
  const seriesHasNewBooks = computed(() => seriesWithNewBooks(seriesListData.value));

  // Nowości w cyklach: najświeżej sprawdzone na górze. Lista bywa długa (kilkanaście cykli): od lg prawa kolumna ma
  // wysokość karty „Teraz czytam” (`lg:h-0 lg:min-h-full`) i lista przewija się w środku; niżej - podgląd + rozwinięcie.
  const NEW_SERIES_PREVIEW = 5;
  const showAllNewSeries = ref(false);
  const checkTime = (series: Series) => (series.checkDate ? moment(series.checkDate).valueOf() : 0);
  const sortedNewSeries = computed(() => [...seriesHasNewBooks.value].sort((a, b) => checkTime(b) - checkTime(a)));
  /** Telefon / tablet: pozycje poza podglądem ukryte do „Pokaż wszystkie”; od lg cała lista przewija się w kolumnie. */
  const newSeriesItemClass = (index: number) =>
    index >= NEW_SERIES_PREVIEW && !showAllNewSeries.value ? 'max-lg:hidden' : '';
  const formatCheckDate = (series: Series) =>
    series.checkDate ? moment(series.checkDate).format('DD.MM.YYYY') : 'nie sprawdzano';

  const currentYear = new Date().getFullYear();
  const { data: booksReadNowData, isFetching: loadingUserbooks } = useUserbooksByStatusAndYearQuery(
    ReadingStatus.READ_NOW,
    currentYear
  );
  const booksReadNow = computed(() => booksReadNowData.value ?? []);

  // Akcje „Czytam teraz” (karty na telefonie, duża karta od md) - te same okna co na półce.
  const actions = ref<InstanceType<typeof ReadNowActions> | null>(null);

  // Telefon: zamiast całego panelu „Zapytaj bibliotekę” jedno pole z trzema wejściami - tekst (klawiatura,
  // też jej mikrofon), skrót dyktowania i zdjęcie okładki - każde otwiera widok wyszukiwania na pełny ekran.
  const showAskDialog = ref(false);
  const askDialog = ref<InstanceType<typeof LibraryAskDialog> | null>(null);
  const speechSupported = isSpeechRecognitionSupported();
  const coverInput = ref<HTMLInputElement | null>(null);

  function onCoverSelected(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (file) askDialog.value?.openWithImage(file);
  }

  // Od lg strona mieści się w oknie: siatka ma wysokość „od swojej góry do dołu okna”, a wiersz z kartą
  // „Teraz czytam” to `minmax(0, max-content)` - rośnie do pełnego opisu, ale nie ponad to miejsce (bez paska
  // przewijania przeglądarki). Na bardzo niskich oknach minimum - wtedy strona po prostu się przewija.
  const MIN_DASHBOARD_HEIGHT = 640;
  const dashboardRef = ref<HTMLElement | null>(null);
  const dashboardHeight = ref<number | null>(null);
  function measureDashboard() {
    const el = dashboardRef.value;
    if (!el) return;
    const scrollOffset = (el.parentElement?.scrollTop ?? 0) + window.scrollY;
    const top = el.getBoundingClientRect().top + scrollOffset;
    dashboardHeight.value = Math.max(MIN_DASHBOARD_HEIGHT, Math.floor(window.innerHeight - top));
  }
  onMounted(() => {
    measureDashboard();
    window.addEventListener('resize', measureDashboard);
  });
  onBeforeUnmount(() => window.removeEventListener('resize', measureDashboard));

  const showSeriesDialog = ref<boolean>(false);
  const selectedSeries = ref<Series | null>(null);
  const showSeries = (series: Series) => {
    selectedSeries.value = series;
    showSeriesDialog.value = true;
  };
</script>

<template>
  <Dialog
    v-if="selectedSeries"
    v-model:visible="showSeriesDialog"
    header=" "
    modal
    class="w-[95vw] md:w-auto md:max-w-[80vw]"
  >
    <series-carousel :series="selectedSeries" />
  </Dialog>

  <ReadNowActions ref="actions" />

  <MainPageShell>
    <template #top>
      <TheMenuLibrary />
    </template>

    <div class="px-4 pt-4 md:hidden">
      <div
        class="flex h-12 items-center rounded-xl border border-surface-300 bg-surface-0 pr-1 transition-colors focus-within:border-primary hover:border-primary dark:border-surface-600 dark:bg-surface-900"
      >
        <button
          type="button"
          class="flex h-full min-w-0 flex-1 items-center gap-3 pl-3.5 text-left"
          @click="askDialog?.open('focus')"
        >
          <i class="pi pi-sparkles text-primary" aria-hidden="true" />
          <span class="truncate text-[15px] text-surface-600 dark:text-surface-400">Zapytaj bibliotekę…</span>
        </button>
        <button
          v-if="speechSupported"
          type="button"
          class="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-primary hover:bg-surface-100 dark:hover:bg-surface-800"
          aria-label="Zapytaj głosem"
          @click="askDialog?.open('voice')"
        >
          <MicrophoneIcon class="h-5 w-5" aria-hidden="true" />
        </button>
        <button
          type="button"
          class="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-primary hover:bg-surface-100 dark:hover:bg-surface-800"
          aria-label="Szukaj po zdjęciu okładki"
          @click="coverInput?.click()"
        >
          <CameraIcon class="h-5 w-5" aria-hidden="true" />
        </button>
        <input
          ref="coverInput"
          type="file"
          accept="image/*"
          class="hidden"
          tabindex="-1"
          aria-hidden="true"
          @change="onCoverSelected"
        />
      </div>
      <LibraryAskDialog ref="askDialog" v-model:visible="showAskDialog" />
    </div>

    <!--
      Wariant C: telefon - kolumna sekcji („Czytam teraz” jako przewijany rząd kart z szybkimi akcjami);
      od md - siatka: duża karta „Teraz czytam”, obok nowości w cyklach i rok, pod spodem „Ostatnio przeczytane”.
    -->
    <div
      ref="dashboardRef"
      class="mx-auto flex w-full max-w-330 flex-col gap-6 px-4 pb-6 pt-5 md:grid md:grid-cols-12 md:gap-5 md:px-8 md:pb-10 md:pt-7 lg:h-(--dashboard-h) lg:grid-rows-[minmax(0,max-content)_auto] lg:content-start"
      :style="dashboardHeight ? { '--dashboard-h': `${dashboardHeight}px` } : undefined"
    >
      <section aria-labelledby="read-now-heading" class="flex flex-col gap-3 md:hidden">
        <div class="flex items-center justify-between">
          <h2
            id="read-now-heading"
            class="flex items-center gap-2 text-xl font-bold text-surface-900 dark:text-surface-0"
          >
            Czytam teraz
            <span class="text-base font-medium text-surface-600 dark:text-surface-400">{{ booksReadNow.length }}</span>
            <ProgressSpinner v-if="loadingUserbooks" style="width: 20px; height: 20px" stroke-width="6" />
          </h2>
          <router-link :to="{ name: 'UserBooksReadNow' }" class="px-1 py-2.5 text-sm font-semibold text-primary">
            Półka
          </router-link>
        </div>
        <div
          v-if="booksReadNow.length > 0"
          class="-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-1"
        >
          <ReadNowCard
            v-for="ub in booksReadNow"
            :key="ub.id"
            :userbook="ub"
            :busy="actions?.markingId === ub.id"
            @mark-as-read="actions?.markAsRead($event)"
            @next-in-series="actions?.askNextInSeries($event)"
            @edit="actions?.edit($event)"
            @delete="actions?.confirmDelete($event)"
          />
        </div>
        <p v-else-if="!loadingUserbooks" class="text-sm text-surface-600 dark:text-surface-400">
          Nic teraz nie czytasz.
        </p>
      </section>

      <div class="hidden md:col-span-12 md:block md:self-start lg:col-span-8 lg:min-h-0 lg:self-stretch">
        <ReadNowFeatured
          :userbooks="booksReadNow"
          :loading="loadingUserbooks"
          :marking-id="actions?.markingId ?? null"
          @mark-as-read="actions?.markAsRead($event)"
          @next-in-series="actions?.askNextInSeries($event)"
          @edit="actions?.edit($event)"
        />
      </div>

      <div
        class="flex flex-col gap-6 md:col-span-12 md:grid md:grid-cols-2 md:gap-5 lg:col-span-4 lg:flex lg:h-0 lg:min-h-full lg:flex-col"
      >
        <YearSummaryCard class="shrink-0" />
        <section
          v-if="seriesHasNewBooks.length > 0"
          aria-labelledby="new-books-heading"
          class="flex flex-col gap-2 lg:min-h-0 lg:flex-1"
        >
          <h2
            id="new-books-heading"
            class="flex items-center gap-2 text-xl font-bold text-surface-900 dark:text-surface-0"
          >
            Nowości w cyklach
            <Badge :value="seriesHasNewBooks.length" />
          </h2>
          <div
            class="overflow-hidden rounded-2xl border border-surface-200 bg-surface-0 lg:min-h-0 lg:flex-1 lg:overflow-y-auto dark:border-surface-700 dark:bg-surface-900"
          >
            <button
              v-for="(series, index) in sortedNewSeries"
              :key="series.id"
              :class="newSeriesItemClass(index)"
              type="button"
              class="flex min-h-15 w-full items-center gap-3 border-b border-surface-200 px-3.5 text-left last:border-b-0 hover:bg-surface-100 dark:border-surface-800 dark:hover:bg-surface-800"
              @click="showSeries(series)"
            >
              <span class="flex min-w-0 flex-1 flex-col gap-0.5">
                <span class="truncate text-[15px] font-semibold text-surface-900 dark:text-surface-0">{{
                  series.title
                }}</span>
                <span class="text-xs text-surface-600 dark:text-surface-400"
                  >sprawdzono {{ formatCheckDate(series) }}</span
                >
              </span>
              <i class="pi pi-chevron-right text-surface-500" aria-hidden="true" />
            </button>
            <button
              v-if="sortedNewSeries.length > NEW_SERIES_PREVIEW"
              type="button"
              class="lg:hidden flex min-h-12 w-full items-center justify-center gap-2 text-sm font-semibold text-primary hover:bg-surface-100 dark:hover:bg-surface-800"
              :aria-expanded="showAllNewSeries"
              @click="showAllNewSeries = !showAllNewSeries"
            >
              {{ showAllNewSeries ? 'Zwiń' : `Pokaż wszystkie (${sortedNewSeries.length})` }}
              <i
                :class="showAllNewSeries ? 'pi pi-chevron-up' : 'pi pi-chevron-down'"
                class="text-xs"
                aria-hidden="true"
              />
            </button>
          </div>
        </section>
      </div>

      <RecentlyReadStrip class="md:col-span-12" />
    </div>
  </MainPageShell>
</template>

<style scoped></style>
