<script setup lang="ts">
  import { computed, ref, watch } from 'vue';
  import { useRoute, useRouter } from 'vue-router';
  import { useToast } from 'primevue/usetoast';
  import TheMenuLibrary from '@/features/library/_shared/TheMenuLibrary.vue';
  import MainPageShell from '@/components/layout/MainPageShell.vue';
  import AddEditSeriesDialog from '@/features/library/series/AddEditSeriesDialog.vue';
  import SeriesList from '@/features/library/series/SeriesList.vue';
  import SeriesDetail from '@/features/library/series/SeriesDetail.vue';
  import type { Series } from '@/features/library/series/types';
  import { sortedSeries, useSeriesListQuery, useSeriesQuery } from '@/features/library/series/queries/useSeriesQueries';
  import {
    useCreateSeriesMutation,
    useCheckSeriesNewVolumesMutation,
    useDeleteSeriesMutation,
    useUpdateSeriesMutation,
  } from '@/features/library/series/queries/useSeriesMutations';
  import { useMediaQuery } from '@/composables/useMediaQuery';
  import { UtilsService } from '@/service/UtilsService';

  /**
   * Cykle: lista + wybrany cykl. Trasa `Series` (`/library/series`) = sama lista, `SeriesDetail`
   * (`/library/series/:id`) = wybrany cykl. Komputer: obie kolumny obok siebie. Telefon: lista albo
   * osobna strona cyklu z „←” (meta `mobileFormPage` - bez dolnej nawigacji).
   */
  const props = defineProps<{
    id?: string;
  }>();

  const route = useRoute();
  const router = useRouter();
  const toast = useToast();
  const isWide = useMediaQuery('(min-width: 768px)');

  const { data: seriesData, isLoading: loadingList } = useSeriesListQuery();
  const seriesList = computed(() => sortedSeries(seriesData.value));

  const selectedId = computed(() => {
    const id = Number(props.id);
    return Number.isFinite(id) && id > 0 ? id : null;
  });
  // Lista ma postęp (`bookCount` / `readCount`); gdy cyklu na niej nie ma (np. świeży link), pobierz go osobno.
  const fromList = computed(() => seriesList.value.find(s => s.id === selectedId.value) ?? null);
  const { data: seriesDetailData, isLoading: loadingDetail } = useSeriesQuery(
    () => selectedId.value ?? 0,
    () => !!selectedId.value && !fromList.value && !loadingList.value
  );
  const selected = computed<Series | null>(() => fromList.value ?? seriesDetailData.value ?? null);

  const showList = computed(() => isWide.value || !selectedId.value);

  function back() {
    if (window.history.state?.back) router.back();
    else void router.push({ name: 'Series' });
  }

  //
  // DODAWANIE / EDYCJA
  //
  const createSeriesMutation = useCreateSeriesMutation();
  const updateSeriesMutation = useUpdateSeriesMutation();
  const deleteSeriesMutation = useDeleteSeriesMutation();

  const showSeriesDialog = ref(false);
  const editingId = ref(0);
  const isEditMode = ref(false);

  function addSeries() {
    isEditMode.value = false;
    editingId.value = 0;
    showSeriesDialog.value = true;
  }
  function editSeries(series: Series) {
    isEditMode.value = true;
    editingId.value = series.id;
    showSeriesDialog.value = true;
  }

  // `?new=1` (np. z innego widoku) otwiera okno nowego cyklu.
  watch(
    () => route.query.new,
    value => {
      if (String(Array.isArray(value) ? value[0] : value) !== '1') return;
      addSeries();
      void router.replace({ query: {} });
    },
    { immediate: true }
  );

  async function submitSeries(series: Series, checkAfterSave: boolean) {
    showSeriesDialog.value = false;
    try {
      if (isEditMode.value) {
        await updateSeriesMutation.mutateAsync(series);
        toast.add({
          severity: 'success',
          summary: 'Potwierdzenie',
          detail: `Zaktualizowano cykl: ${series.title}`,
          life: 3000,
        });
      } else {
        const created = await createSeriesMutation.mutateAsync(series);
        toast.add({
          severity: 'success',
          summary: 'Potwierdzenie',
          detail: `Dodano cykl: ${series.title}`,
          life: 3000,
        });
        if (created?.id) {
          void router.push({ name: 'SeriesDetail', params: { id: created.id } });
          if (checkAfterSave) checkNewVolumes(created.id);
        }
      }
    } catch (error) {
      toast.add({
        severity: 'error',
        summary: 'Błąd',
        detail: UtilsService.getApiErrorMessage(
          error,
          `Nie udało się ${isEditMode.value ? 'zaktualizować' : 'dodać'} cyklu: ${series.title}`
        ),
        life: 5000,
      });
    }
  }

  /** Nowy cykl z obsługiwanym źródłem: od razu tomy ze źródła (postęp i „nowe”). */
  const { mutate: checkSeries } = useCheckSeriesNewVolumesMutation();
  function checkNewVolumes(seriesId: number) {
    toast.add({ severity: 'info', summary: 'Sprawdzam tomy', detail: 'Czytam strony cyklu w źródłach…', life: 3000 });
    checkSeries(
      { seriesId },
      {
        onError: error =>
          toast.add({
            severity: 'error',
            summary: 'Błąd',
            detail: UtilsService.getApiErrorMessage(error, 'Nie udało się sprawdzić tomów w źródłach.'),
            life: 5000,
          }),
      }
    );
  }

  //
  // USUWANIE
  //
  const seriesToDelete = ref<Series | null>(null);
  const showDeleteDialog = computed({
    get: () => !!seriesToDelete.value,
    set: value => {
      if (!value) seriesToDelete.value = null;
    },
  });
  function askDelete(series: Series) {
    showSeriesDialog.value = false;
    seriesToDelete.value = series;
  }
  async function confirmDelete() {
    const series = seriesToDelete.value;
    if (!series) return;
    try {
      await deleteSeriesMutation.mutateAsync(series.id);
      seriesToDelete.value = null;
      toast.add({
        severity: 'success',
        summary: 'Potwierdzenie',
        detail: `Usunięto cykl: ${series.title}`,
        life: 3000,
      });
      void router.push({ name: 'Series' });
    } catch (error) {
      toast.add({
        severity: 'error',
        summary: 'Błąd',
        detail: UtilsService.getApiErrorMessage(error, `Nie udało się usunąć cyklu: ${series.title}`),
        life: 5000,
      });
    }
  }
</script>

<template>
  <AddEditSeriesDialog
    v-model:visible="showSeriesDialog"
    :id-series="editingId"
    :is-edit="isEditMode"
    offer-check
    deletable
    @save="submitSeries"
    @cancel="showSeriesDialog = false"
    @delete="askDelete"
  />
  <Dialog
    v-model:visible="showDeleteDialog"
    modal
    header="Usunąć cykl?"
    :draggable="false"
    :pt="{ root: { class: 'w-[calc(100vw-2rem)] max-w-md' } }"
  >
    <p class="text-surface-700 dark:text-surface-200">
      Cykl <strong class="text-surface-900 dark:text-surface-0">„{{ seriesToDelete?.title }}”</strong> zniknie z
      biblioteki. Backend nie pozwoli go usunąć, dopóki należą do niego książki.
    </p>
    <template #footer>
      <Button label="Anuluj" text severity="secondary" @click="seriesToDelete = null" />
      <Button
        label="Usuń cykl"
        icon="pi pi-trash"
        severity="danger"
        :loading="deleteSeriesMutation.isPending.value"
        @click="confirmDelete"
      />
    </template>
  </Dialog>

  <MainPageShell :scroll-default-slot="!isWide">
    <template #top>
      <TheMenuLibrary />
    </template>

    <div class="flex min-h-0 flex-1 md:grid md:grid-cols-[22rem_minmax(0,1fr)] xl:grid-cols-[25rem_minmax(0,1fr)]">
      <aside
        v-if="showList"
        aria-label="Lista cykli"
        class="flex min-h-0 w-full flex-col md:border-r md:border-surface-200 md:bg-surface-50 dark:md:border-surface-800 dark:md:bg-surface-950"
      >
        <SeriesList :series="seriesList" :loading="loadingList" :selected-id="selectedId" @add="addSeries" />
      </aside>

      <main v-if="isWide || selectedId" class="min-h-0 w-full min-w-0 md:overflow-y-auto">
        <SeriesDetail
          v-if="selected"
          :key="selected.id"
          :series="selected"
          @back="back"
          @edit="editSeries"
          @delete="seriesToDelete = $event"
        />
        <p v-else-if="selectedId && (loadingList || loadingDetail)" class="p-8 text-surface-600 dark:text-surface-400">
          Wczytywanie…
        </p>
        <p v-else-if="selectedId" class="p-8 text-surface-600 dark:text-surface-400">Nie znaleziono cyklu.</p>
        <div
          v-else
          class="flex h-full flex-col items-center justify-center gap-2 p-8 text-center text-surface-600 dark:text-surface-400"
        >
          <i class="pi pi-clone text-3xl" aria-hidden="true" />
          <p>Wybierz cykl z listy, aby zobaczyć tomy i postęp.</p>
        </div>
      </main>
    </div>
  </MainPageShell>
</template>
