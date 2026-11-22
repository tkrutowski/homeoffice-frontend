<script setup lang="ts">
  import TheMenuLibrary from '@/features/library/_shared/TheMenuLibrary.vue';
  import MainPageShell from '@/components/layout/MainPageShell.vue';
  import UserBookSmall from '@/features/library/shelf/UserBookSmall.vue';
  import AddEditUserBookDialog from '@/features/library/shelf/AddEditUserBookDialog.vue';
  import { computed, nextTick, ref } from 'vue';
  import type { Series, UserBook } from '@/features/library/shelf/types';
  import { ReadingStatus } from '@/features/library/shelf/types';
  import { useUserbooksByStatusQuery } from '@/features/library/shelf/queries/useUserbooksQueries';
  import {
    useDeleteUserbookMutation,
    useUpdateUserbookMutation,
  } from '@/features/library/shelf/queries/useUserbooksMutations';
  import { UtilsService } from '@/service/UtilsService';

  import { useToast } from 'primevue/usetoast';
  import ConfirmationDialog from '@/components/ConfirmationDialog.vue';
  import type { AxiosError } from 'axios';
  import SeriesAssistantDialog from '@/features/library/series/SeriesAssistantDialog.vue';
  import { hasSupportedSeriesSource } from '@/features/library/series/seriesSource';

  const toast = useToast();

  const { data: userbooksData, isLoading: loadingUserbooks } = useUserbooksByStatusQuery(ReadingStatus.READ_NOW);
  const userbooks = computed<UserBook[]>(() => userbooksData.value ?? []);

  const updateUserbookMutation = useUpdateUserbookMutation();
  const deleteUserbookMutation = useDeleteUserbookMutation();

  //
  //-------------------------------------------------USERBOOK EDIT-------------------------------------------------
  //
  const showUserbookDialog = ref<boolean>(false);
  const tempUserbook = ref<UserBook | null>(null);
  const editUserbook = (newUserbook: UserBook) => {
    tempUserbook.value = newUserbook;
    showUserbookDialog.value = true;
  };
  const submitEditUserbook = async (newUserbook: UserBook) => {
    showUserbookDialog.value = false;
    if (newUserbook) {
      // Status sprzed edycji: karta pochodzi z listy „Czytam teraz”.
      const wasReading = tempUserbook.value?.readingStatus === ReadingStatus.READ_NOW;
      try {
        await updateUserbookMutation.mutateAsync(newUserbook);
        toast.add({
          severity: 'success',
          summary: 'Potwierdzenie',
          detail: 'Zaaktualizowano książkę na półce: ' + newUserbook.book?.title,
          life: 3000,
        });
        const series = newUserbook.book?.series;
        if (
          wasReading &&
          newUserbook.readingStatus === ReadingStatus.READ &&
          series &&
          hasSupportedSeriesSource(series)
        ) {
          offerNextInSeries(newUserbook, series);
        }
      } catch (reason) {
        toast.add({
          severity: 'error',
          summary: 'Błąd',
          detail: UtilsService.getApiErrorMessage(reason, 'Błąd podczas aktualizacji książki.'),
          life: 5000,
        });
      }
    }
  };
  //
  //-------------------------------------------------CO DALEJ W CYKLU (asystent AI)----------------------------------
  //
  const assistantDialogRef = ref<InstanceType<typeof SeriesAssistantDialog> | null>(null);
  const showAssistantDialog = ref(false);
  const assistantSeries = ref<Series | null>(null);

  /** Pytanie o następny tom; tom READING liczy się w backendzie jak przeczytany, więc „następny” = po bieżącym. */
  async function askNextInSeries(userbook: UserBook) {
    const series = userbook.book?.series;
    if (!series) return;
    assistantSeries.value = series;
    // Zmiana cyklu czyści poprzednią odpowiedź w oknie - poczekaj na to przed wysłaniem pytania.
    await nextTick();
    assistantDialogRef.value?.askAbout('SERIES_NEXT');
  }

  // Po oznaczeniu książki jako przeczytanej: propozycja, nie automat - każde pytanie kosztuje model AI.
  const showNextInSeriesConfirmation = ref(false);
  const finishedUserbook = ref<UserBook | null>(null);
  const nextInSeriesMessage = computed(() => {
    const book = finishedUserbook.value?.book;
    if (!book?.series) return '';
    return `Skończona: <b>${book.title}</b>. Sprawdzić, jaki jest następny tom cyklu <b>${book.series.title}</b>?`;
  });

  function offerNextInSeries(userbook: UserBook, series: Series) {
    finishedUserbook.value = { ...userbook, book: userbook.book ? { ...userbook.book, series } : null };
    showNextInSeriesConfirmation.value = true;
  }

  function confirmNextInSeries() {
    showNextInSeriesConfirmation.value = false;
    if (finishedUserbook.value) void askNextInSeries(finishedUserbook.value);
  }

  //
  //-------------------------------------------------USERBOOK DELETE -------------------------------------------------
  //
  const showDeleteConfirmationDialog = ref<boolean>(false);
  const confirmDelete = (userbook: UserBook) => {
    tempUserbook.value = userbook;
    showDeleteConfirmationDialog.value = true;
  };
  const deleteConfirmationMessage = computed(() => {
    if (tempUserbook.value) return `Czy chcesz usunąc z półki książkę: <b>${tempUserbook.value?.book?.title}</b>?`;
    return 'No message';
  });
  const submitDelete = async () => {
    showDeleteConfirmationDialog.value = false;
    if (tempUserbook.value) {
      try {
        await deleteUserbookMutation.mutateAsync(tempUserbook.value.id);
        toast.add({
          severity: 'success',
          summary: 'Potwierdzenie',
          detail: 'Usunięto z półki książkę: ' + tempUserbook.value?.book?.title,
          life: 3000,
        });
      } catch (reason) {
        toast.add({
          severity: 'error',
          summary: (reason as AxiosError)?.message,
          detail: 'Błąd podczas usuwania książki z półki: ' + tempUserbook.value?.book?.title,
          life: 3000,
        });
      }
    }
  };
</script>

<template>
  <AddEditUserBookDialog
    v-model:visible="showUserbookDialog"
    :id-book="tempUserbook?.id"
    :is-edit="true"
    @save="submitEditUserbook"
    @cancel="showUserbookDialog = false"
  />
  <ConfirmationDialog
    v-model:visible="showDeleteConfirmationDialog"
    :msg="deleteConfirmationMessage"
    label="Usuń"
    @save="submitDelete"
    @cancel="showDeleteConfirmationDialog = false"
  />

  <ConfirmationDialog
    v-model:visible="showNextInSeriesConfirmation"
    :msg="nextInSeriesMessage"
    label="Sprawdź następny tom"
    @save="confirmNextInSeries"
    @cancel="showNextInSeriesConfirmation = false"
  />
  <SeriesAssistantDialog ref="assistantDialogRef" v-model:visible="showAssistantDialog" :series="assistantSeries" />

  <MainPageShell>
    <template #top>
      <TheMenuLibrary />
    </template>

    <div>
      <div class="flex mt-5 dark:bg-surface-800 bg-surface-300 h-14 justify-center items-center gap-4">
        <p class="text-3xl font-semibold text-primary">Moja półka - aktualnie czytane...</p>
        <div v-if="loadingUserbooks">
          <ProgressSpinner style="width: 30px; height: 30px" stroke-width="5" />
        </div>
      </div>

      <div class="flex flex-row flex-wrap justify-center">
        <div v-for="ub in userbooks" :key="ub.id">
          <UserBookSmall
            :userbook="ub"
            show-next-in-series
            @edit="editUserbook"
            @delete="confirmDelete"
            @next-in-series="askNextInSeries"
          />
        </div>
      </div>
    </div>
  </MainPageShell>
</template>

<style scoped></style>
