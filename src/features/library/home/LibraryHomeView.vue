<script setup lang="ts">
  import TheMenuLibrary from '@/features/library/_shared/TheMenuLibrary.vue';
  import MainPageShell from '@/components/layout/MainPageShell.vue';
  import UserBookLarge from '@/features/library/shelf/UserBookLarge.vue';
  import { UtilsService } from '@/service/UtilsService';
  import { computed, ref } from 'vue';
  import { seriesWithNewBooks, useSeriesListQuery } from '@/features/library/series/queries/useSeriesQueries';
  import { useUserbooksByStatusAndYearQuery } from '@/features/library/shelf/queries/useUserbooksQueries';
  import SeriesCarousel from '@/features/library/series/SeriesCarusel.vue';
  import LibraryAskPanel from '@/features/library/home/LibraryAskPanel.vue';
  import type { Series } from '@/features/library/series/types';
  import { ReadingStatus } from '@/features/library/shelf/types';

  UtilsService.getTypesForLibrary();

  const { data: seriesListData } = useSeriesListQuery();
  const seriesHasNewBooks = computed(() => seriesWithNewBooks(seriesListData.value));

  const currentYear = new Date().getFullYear();
  const { data: booksReadNowData, isFetching: loadingUserbooks } = useUserbooksByStatusAndYearQuery(
    ReadingStatus.READ_NOW,
    currentYear
  );
  const booksReadNow = computed(() => booksReadNowData.value ?? []);

  const responsiveOptions = ref([
    {
      breakpoint: '2200px',
      numVisible: 1,
      numScroll: 1,
    },
  ]);

  const showSeriesDialog = ref<boolean>(false);
  const selectedSeries = ref<Series | null>(null);
  const showSeries = (series: Series) => {
    selectedSeries.value = series;
    showSeriesDialog.value = true;
  };
</script>

<template>
  <Dialog v-if="selectedSeries" v-model:visible="showSeriesDialog" header=" " modal style="max-width: 80vw">
    <series-carousel :series="selectedSeries" />
  </Dialog>

  <MainPageShell>
    <template #top>
      <TheMenuLibrary />
    </template>

    <div class="grid grid-cols-9 gap-4 m-6">
      <LibraryAskPanel class="col-span-9" :reading-now="booksReadNow" :series-with-new-books="seriesHasNewBooks" />

      <Card class="col-span-2">
        <template #title>
          <div class="flex justify-center">
            <span class="font-bold text-2xl">Nowe ksiązki</span>
          </div>
        </template>
        <template #content>
          <ScrollPanel style="width: 100%; height: 700px">
            <div
              v-for="series in seriesHasNewBooks"
              :key="series.id"
              class="hover:bg-surface-100 dark:hover:bg-surface-800 border border-primary rounded-lg p-4 mb-4 cursor-pointer"
              @click="showSeries(series)"
            >
              <p class="pb-2">
                Cykl:
                <span class="text-xl font-semibold pl-2">{{ series.title }}</span>
              </p>
              <p class="pb-2">
                Data:
                <span class="font-semibold pl-2">{{ series.checkDate }}</span>
              </p>
            </div>
          </ScrollPanel>
        </template>
      </Card>

      <Panel class="col-span-7">
        <template #header>
          <div class="w-full flex justify-center gap-4">
            <span class="font-bold text-3xl ml-2 text-color">Aktualnie czytane...</span>
            <div v-if="loadingUserbooks">
              <ProgressSpinner style="width: 35px; height: 35px" stroke-width="5" />
            </div>
          </div>
        </template>
        <Carousel :value="booksReadNow" :num-visible="1" :num-scroll="1" :responsive-options="responsiveOptions">
          <template #item="slotProps">
            <div class="card flex justify-center">
              <UserBookLarge :userbook="slotProps.data" />
            </div>
          </template>
        </Carousel>
      </Panel>
    </div>
  </MainPageShell>
</template>

<style scoped></style>
