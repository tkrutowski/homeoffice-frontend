<script setup lang="ts">
  import { computed, nextTick, ref } from 'vue';
  import { useToast } from 'primevue/usetoast';
  import type { AxiosError } from 'axios';
  import AddEditUserBookDialog from '@/features/library/shelf/AddEditUserBookDialog.vue';
  import ConfirmationDialog from '@/components/ConfirmationDialog.vue';
  import SeriesAssistantDialog from '@/features/library/series/SeriesAssistantDialog.vue';
  import { hasSupportedSeriesSource } from '@/features/library/series/seriesSource';
  import type { Series, UserBook } from '@/features/library/shelf/types';
  import { ReadingStatus } from '@/features/library/shelf/types';
  import {
    useCreateUserbookMutation,
    useDeleteUserbookMutation,
    useUpdateUserbookMutation,
  } from '@/features/library/shelf/queries/useUserbooksMutations';
  import { cloneUserBook } from '@/features/library/_shared/cloneEntities';
  import { UtilsService } from '@/service/UtilsService';

  /**
   * Akcje na pozycjach półki (półka „Czytam teraz”, tablica, karta książki): edycja, usunięcie z półki, „Przeczytana”,
   * „Co dalej w cyklu?”, dodanie książki na półkę. Trzyma okna dialogowe; widok wywołuje metody przez ref
   * (`edit`, `confirmDelete`, `markAsRead`, `askNextInSeries`, `askAboutSeries`, `addToShelf`).
   */
  const toast = useToast();
  const updateUserbookMutation = useUpdateUserbookMutation();
  const deleteUserbookMutation = useDeleteUserbookMutation();
  const createUserbookMutation = useCreateUserbookMutation();

  //
  //-------------------------------------------------EDYCJA-------------------------------------------------
  //
  const showUserbookDialog = ref<boolean>(false);
  const tempUserbook = ref<UserBook | null>(null);
  function edit(userbook: UserBook) {
    tempUserbook.value = userbook;
    showUserbookDialog.value = true;
  }

  /** Zapis i - gdy książka przeszła z „Czytam teraz” do przeczytanych - propozycja następnego tomu. */
  async function saveUserbook(updated: UserBook, wasReading: boolean, successDetail: string): Promise<void> {
    try {
      await updateUserbookMutation.mutateAsync(updated);
      toast.add({ severity: 'success', summary: 'Potwierdzenie', detail: successDetail, life: 3000 });
      const series = updated.book?.series;
      if (wasReading && updated.readingStatus === ReadingStatus.READ && series && hasSupportedSeriesSource(series)) {
        offerNextInSeries(updated, series);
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

  async function submitEditUserbook(newUserbook: UserBook) {
    showUserbookDialog.value = false;
    if (!newUserbook) return;
    // Status sprzed edycji: karta pochodzi z listy „Czytam teraz”.
    const wasReading = tempUserbook.value?.readingStatus === ReadingStatus.READ_NOW;
    await saveUserbook(newUserbook, wasReading, 'Zaaktualizowano książkę na półce: ' + newUserbook.book?.title);
  }

  //
  //-------------------------------------------------PRZECZYTANA (szybka akcja)-------------------------------------
  //
  const markingId = ref<number | null>(null);
  async function markAsRead(userbook: UserBook) {
    if (markingId.value !== null) return;
    const updated = cloneUserBook(userbook);
    const today = new Date();
    updated.readingStatus = ReadingStatus.READ;
    updated.readTo = today;
    // Data końca wymaga daty początku (walidacja jak w AddEditUserBookDialog).
    if (!updated.readFrom) updated.readFrom = today;
    markingId.value = userbook.id;
    try {
      await saveUserbook(updated, true, 'Oznaczono jako przeczytaną: ' + userbook.book?.title);
    } finally {
      markingId.value = null;
    }
  }

  //
  //-------------------------------------------------ZACZNIJ CZYTAĆ (Poczekalnia)-----------------------------------
  //
  const startingId = ref<number | null>(null);
  async function startReading(userbook: UserBook) {
    if (startingId.value !== null) return;
    const updated = cloneUserBook(userbook);
    updated.readingStatus = ReadingStatus.READ_NOW;
    updated.readTo = null;
    if (!updated.readFrom) updated.readFrom = new Date();
    startingId.value = userbook.id;
    try {
      await saveUserbook(updated, false, 'Zaczęto czytać: ' + userbook.book?.title);
    } finally {
      startingId.value = null;
    }
  }

  //
  //-------------------------------------------------CO DALEJ W CYKLU (asystent AI)----------------------------------
  //
  const assistantDialogRef = ref<InstanceType<typeof SeriesAssistantDialog> | null>(null);
  const showAssistantDialog = ref(false);
  const assistantSeries = ref<Series | null>(null);

  /** Pytanie o następny tom; tom READING liczy się w backendzie jak przeczytany, więc „następny” = po bieżącym. */
  async function askNextInSeries(userbook: UserBook) {
    const series = userbook.book?.series;
    if (series) await askAboutSeries(series);
  }

  async function askAboutSeries(series: Series) {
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
  //-------------------------------------------------USUNIĘCIE Z PÓŁKI------------------------------------------------
  //
  const showDeleteConfirmationDialog = ref<boolean>(false);
  function confirmDelete(userbook: UserBook) {
    tempUserbook.value = userbook;
    showDeleteConfirmationDialog.value = true;
  }
  const deleteConfirmationMessage = computed(() => {
    if (tempUserbook.value) return `Czy chcesz usunąc z półki książkę: <b>${tempUserbook.value?.book?.title}</b>?`;
    return 'No message';
  });
  async function submitDelete() {
    showDeleteConfirmationDialog.value = false;
    if (!tempUserbook.value) return;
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

  //
  //-------------------------------------------------DODANIE NA PÓŁKĘ-------------------------------------------------
  //
  const showAddDialog = ref(false);
  const addBookId = ref(0);
  function addToShelf(bookId: number) {
    addBookId.value = bookId;
    showAddDialog.value = true;
  }
  async function submitAdd(newUserbook: UserBook) {
    showAddDialog.value = false;
    if (!newUserbook) return;
    try {
      await createUserbookMutation.mutateAsync(newUserbook);
      toast.add({
        severity: 'success',
        summary: 'Potwierdzenie',
        detail: 'Dodano książkę na półkę: ' + newUserbook.book?.title,
        life: 3000,
      });
    } catch (reason) {
      toast.add({
        severity: 'error',
        summary: 'Błąd',
        detail: UtilsService.getApiErrorMessage(reason, 'Błąd podczas dodawania książki na półkę.'),
        life: 5000,
      });
    }
  }

  defineExpose({
    edit,
    confirmDelete,
    markAsRead,
    startReading,
    askNextInSeries,
    askAboutSeries,
    addToShelf,
    markingId,
    startingId,
  });
</script>

<template>
  <AddEditUserBookDialog
    v-model:visible="showUserbookDialog"
    :id-book="tempUserbook?.id"
    :is-edit="true"
    deletable
    @save="submitEditUserbook"
    @delete="confirmDelete"
    @cancel="showUserbookDialog = false"
  />
  <AddEditUserBookDialog
    v-model:visible="showAddDialog"
    :id-book="addBookId"
    @save="submitAdd"
    @cancel="showAddDialog = false"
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
</template>
