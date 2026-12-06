<script setup lang="ts">
  import { computed, nextTick, type PropType, ref, watch } from 'vue';
  import BookstoreDialog from '@/features/library/bookstores/BookstoreDialog.vue';
  import UserBookFormFields from '@/features/library/shelf/UserBookFormFields.vue';
  import { TranslationService } from '@/service/TranslationService.ts';
  import { findBookstore, useBookstoresQuery } from '@/features/library/bookstores/queries/useBookstoresQueries';
  import { useCreateBookstoreMutation } from '@/features/library/bookstores/queries/useBookstoresMutations';
  import { useUserbookQuery, useUserbooksByBookIdQuery } from '@/features/library/shelf/queries/useUserbooksQueries';
  import { useAudiobookAvailabilityQuery, useBookQuery } from '@/features/library/catalog/queries/useBooksQueries';
  import {
    type Bookstore,
    EditionType,
    OwnershipStatus,
    ReadingStatus,
    type UserBook,
  } from '@/features/library/shelf/types';
  import { UtilsService } from '@/service/UtilsService.ts';
  import { cloneBook, cloneUserBook } from '@/features/library/_shared/cloneEntities';
  import { useToast } from 'primevue/usetoast';
  import { isRealSeries } from '@/features/library/series/seriesSource';
  import noCover from '@/assets/images/no_cover.png';
  import type { AxiosError } from 'axios';

  UtilsService.getTypesForLibrary();

  const toast = useToast();
  const visible = defineModel<boolean>('visible', { default: false });

  const emit = defineEmits<{
    (e: 'save', userbook: UserBook): void;
    (e: 'cancel'): void;
    /** „Usuń z półki” (tylko z `deletable`) - potwierdzenie i usunięcie robi rodzic. */
    (e: 'delete', userbook: UserBook): void;
  }>();
  const props = defineProps({
    idBook: {
      type: Number,
      require: true,
      default: 0,
    },
    isEdit: {
      type: Boolean,
      require: false,
      default: false,
    },
    // Podpowiedzi z wyszukiwania zdaniem: wartości domyślne przy dodawaniu nowej pozycji (nie przy edycji).
    defaultEditionType: {
      type: String as PropType<`${EditionType}` | null>,
      required: false,
      default: null,
    },
    defaultOwnershipStatus: {
      type: String as PropType<`${OwnershipStatus}` | null>,
      required: false,
      default: null,
    },
    /** Pokaż „Usuń z półki” w stopce (edycja z miejsc, które obsługują usuwanie). */
    deletable: {
      type: Boolean,
      default: false,
    },
  });

  const editionPillOptions = [
    {
      value: EditionType.BOOK,
      label: TranslationService.translateEnum('EditionType', 'BOOK'),
      icon: 'pi pi-book',
    },
    {
      value: EditionType.AUDIOBOOK,
      label: TranslationService.translateEnum('EditionType', 'AUDIOBOOK'),
      icon: 'pi pi-headphones',
    },
    {
      value: EditionType.EBOOK,
      label: TranslationService.translateEnum('EditionType', 'EBOOK'),
      icon: 'pi pi-tablet',
    },
  ];

  const ownershipPillOptions = [
    {
      value: OwnershipStatus.HAVE,
      label: TranslationService.translateEnum('OwnershipStatus', 'HAVE'),
      icon: 'pi pi-box',
    },
    {
      value: OwnershipStatus.WANT,
      label: TranslationService.translateEnum('OwnershipStatus', 'WANT'),
      icon: 'pi pi-shopping-cart',
    },
    {
      value: OwnershipStatus.READ_ONLY,
      label: TranslationService.translateEnum('OwnershipStatus', 'READ_ONLY'),
      icon: 'pi pi-eye',
    },
  ];
  const submitted = ref<boolean>(false);
  const selectedBookstore = ref<Bookstore | null>();
  const showAddBookstoreModal = ref<boolean>(false);
  const userbook = ref<UserBook>({
    id: 0,
    idUser: 0,
    book: null,
    idBookstore: 0,
    editionType: EditionType.AUDIOBOOK,
    readingStatus: ReadingStatus.NOT_READ,
    ownershipStatus: OwnershipStatus.READ_ONLY,
    readFrom: null,
    readTo: null,
    info: '',
  });

  const { data: bookstoresData, isLoading: loadingBookstore } = useBookstoresQuery();
  const createBookstoreMutation = useCreateBookstoreMutation();

  const isEditEnabled = computed(() => props.isEdit && props.idBook > 0);
  const { data: userbookData, refetch: refetchUserbook } = useUserbookQuery(() => props.idBook, isEditEnabled);

  const isNewBookEnabled = computed(() => !props.isEdit && props.idBook > 0);
  const { data: newBookData } = useBookQuery(() => props.idBook, isNewBookEnabled);

  const audiobookBookId = computed(() => userbook.value.book?.id ?? 0);
  // Dostępność audiobooka sprawdzana dopiero przy wydaniu Audiobook (odpytuje zewnętrzne księgarnie).
  const checkAudiobook = computed(
    () => audiobookBookId.value > 0 && userbook.value.editionType === EditionType.AUDIOBOOK
  );
  const { data: audiobookAvailabilityData, isFetching: loadingAudiobookAvailability } = useAudiobookAvailabilityQuery(
    audiobookBookId,
    checkAudiobook
  );
  const audiobookAvailability = computed(() => audiobookAvailabilityData.value ?? null);

  // Tylko jedna pozycja na półce może być "W poczekalni" lub "Czytana" (na "Przeczytane" nie ma limitu).
  const bookIdForDuplicateCheck = computed(() => userbook.value.book?.id ?? 0);
  const { data: existingUserbooksData } = useUserbooksByBookIdQuery(bookIdForDuplicateCheck);
  const existingUserbooks = computed<UserBook[]>(() => existingUserbooksData.value ?? []);
  const conflictingUserbook = computed<UserBook | null>(() => {
    const status = userbook.value.readingStatus;
    if (status !== ReadingStatus.NOT_READ && status !== ReadingStatus.READ_NOW) return null;
    return existingUserbooks.value.find(ub => ub.id !== userbook.value.id && ub.readingStatus === status) ?? null;
  });
  const duplicateStatusMessage = computed(() => {
    const conflict = conflictingUserbook.value;
    if (!conflict) return '';
    const statusLabel = TranslationService.translateEnum('ReadingStatus', conflict.readingStatus);
    return `Ta książka jest już na półce w statusie „${statusLabel}”. Zaktualizuj istniejący wpis zamiast dodawać nowy.`;
  });

  function toDateOrNull(value: Date | string | null | undefined): Date | null {
    if (value == null || value === '') return null;
    return UtilsService.formatDate(value) ?? null;
  }

  // Blokuje auto-czyszczenie dat (patrz watch na readingStatus) podczas wgrywania zapisanej pozycji z bazy.
  const applyingFromDb = ref(false);

  function applyUserbookFromDb(result: UserBook) {
    applyingFromDb.value = true;
    const cloned = cloneUserBook(result);
    cloned.readFrom = toDateOrNull(cloned.readFrom);
    cloned.readTo = toDateOrNull(cloned.readTo);
    userbook.value = cloned;
    selectedBookstore.value = findBookstore(bookstoresData.value, userbook.value.idBookstore);
    readingDateFrom.value = cloned.readFrom;
    readingDateTo.value = cloned.readTo;
    void nextTick(() => {
      applyingFromDb.value = false;
    });
  }

  // Nowa książka na półkę: dociągnij dane katalogowe wybranej książki
  watch(newBookData, book => {
    if (book) userbook.value.book = cloneBook(book);
  });
  // Edycja: dociągnij dane zapisanej pozycji na półce
  watch(userbookData, result => {
    if (result) applyUserbookFromDb(result);
  });

  // Dociągnięcie/aktualizacja listy księgarni po jej załadowaniu lub zmianie
  watch(bookstoresData, bookstores => {
    if (userbook.value.idBookstore) {
      selectedBookstore.value = findBookstore(bookstores, userbook.value.idBookstore);
    }
  });

  // Watch for dialog visibility to reload data when dialog opens
  watch(visible, (isVisible: boolean | undefined) => {
    if (isVisible && isEditEnabled.value) {
      void refetchUserbook();
    }
    if (isVisible && !props.isEdit) {
      if (props.defaultEditionType) userbook.value.editionType = props.defaultEditionType as EditionType;
      if (props.defaultOwnershipStatus) {
        userbook.value.ownershipStatus = props.defaultOwnershipStatus as OwnershipStatus;
      }
    }
  });
  const readingDateFrom = ref<Date | null>(null);
  watch(readingDateFrom, (newDate: Date | null) => {
    console.log('date from ', newDate);
    if (userbook.value) userbook.value.readFrom = newDate;
  });
  const readingDateTo = ref<Date | null>(null);
  watch(readingDateTo, (newDate: Date | null) => {
    if (userbook.value) userbook.value.readTo = newDate;
  });
  function today(): Date {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  }

  // „Czytana do” wpisana automatycznie - podpowiedź przy polu, dopóki użytkownik jej nie zmieni.
  const readToAutoFilled = ref(false);
  let autoReadTo: Date | null = null;
  watch(readingDateTo, value => {
    if (value !== autoReadTo) readToAutoFilled.value = false;
  });

  // Planuję: bez dat. Czytam: bez daty końca, a brak początku = dziś. Przeczytana: brak końca = dziś.
  watch(
    () => userbook.value.readingStatus,
    status => {
      if (applyingFromDb.value) return;
      if (status === ReadingStatus.NOT_READ) {
        readingDateFrom.value = null;
        readingDateTo.value = null;
      } else if (status === ReadingStatus.READ_NOW) {
        readingDateTo.value = null;
        if (!readingDateFrom.value) readingDateFrom.value = today();
      } else if (status === ReadingStatus.READ && !readingDateTo.value) {
        autoReadTo = today();
        readingDateTo.value = autoReadTo;
        readToAutoFilled.value = true;
      }
    }
  );

  //
  // NAGŁÓWEK: której książki dotyczy okno
  //
  const book = computed(() => userbook.value.book);
  const bookCover = computed(() => (book.value?.cover ? book.value.cover : noCover));
  const bookAuthors = computed(() => (book.value?.authors ?? []).map(a => `${a.firstName} ${a.lastName}`).join(', '));
  const bookSeries = computed(() => {
    const series = book.value?.series;
    if (!isRealSeries(series)) return null;
    return book.value?.bookInSeriesNo ? `${series.title} #${book.value.bookInSeriesNo}` : series.title;
  });

  function requestDelete() {
    const current = userbook.value;
    visible.value = false;
    emit('delete', current);
  }
  const isValid = () => {
    return (
      showErrorBookstore() ||
      showErrorOwnership() ||
      showErrorDateFrom() ||
      showErrorDateTo() ||
      showErrorReadingStatus() ||
      showErrorEditionType() ||
      showErrorDuplicateStatus()
    );
  };
  const showErrorDuplicateStatus = () => {
    return submitted.value && conflictingUserbook.value !== null;
  };
  const showErrorBookstore = () => {
    return submitted.value && userbook.value.idBookstore === 0;
  };
  const showErrorOwnership = () => {
    return submitted.value && !userbook.value.ownershipStatus;
  };
  const showErrorEditionType = () => {
    return submitted.value && !userbook.value.editionType;
  };
  const showErrorReadingStatus = () => {
    return submitted.value && !userbook.value.readingStatus;
  };
  const showErrorDateFrom = () => {
    return (
      submitted.value &&
      (userbook.value.readingStatus === ReadingStatus.READ_NOW ||
        userbook.value.readingStatus === ReadingStatus.READ) &&
      !userbook.value.readFrom
    );
  };
  const showErrorDateTo = () => {
    return (
      submitted.value &&
      userbook.value.readingStatus === ReadingStatus.READ &&
      (!userbook.value.readFrom || // Sprawdzenie, czy readFrom istnieje
        !userbook.value.readTo || // Sprawdzenie, czy readTo istnieje
        new Date(userbook.value.readTo) <= new Date(userbook.value.readFrom)) // Sprawdzenie kolejności dat
    );
  };

  const getReadToMessage = computed(() => {
    if (!userbook.value.readFrom && userbook.value.readTo) {
      return 'Brak daty rozpoczęcia.';
    }
    if (
      userbook.value.readFrom &&
      userbook.value.readTo &&
      new Date(userbook.value.readTo) <= new Date(userbook.value.readFrom)
    ) {
      return 'Data zakończenia musi być późniejsza niż data rozpoczęcia';
    }
    return 'Pole jest wymagane.';
  });

  const submit = () => {
    submitted.value = true;
    if (!isValid()) {
      emit('save', userbook.value);
      submitted.value = false;
      reset();
    }
  };

  function reset() {
    userbook.value = {
      id: 0,
      idUser: 0,
      book: null,
      idBookstore: 0,
      editionType: EditionType.AUDIOBOOK,
      readingStatus: ReadingStatus.NOT_READ,
      ownershipStatus: OwnershipStatus.READ_ONLY,
      readFrom: null,
      readTo: null,
      info: '',
    };
    selectedBookstore.value = null;
    readingDateFrom.value = null;
    readingDateTo.value = null;
    readToAutoFilled.value = false;
  }

  function onDialogHide() {
    reset();
    submitted.value = false;
    emit('cancel');
  }

  const cancel = () => {
    visible.value = false;
  };

  //--------------------------------------------------BOOKSTORE
  //
  /** Nazwa wpisana w wyszukiwanie listy księgarń - wstępnie w oknie „Nowa księgarnia”. */
  const addBookstoreName = ref('');
  function openAddBookstore(name: string) {
    addBookstoreName.value = name;
    showAddBookstoreModal.value = true;
  }

  /** Z `BookstoreDialog` (nazwa wymagana, adres opcjonalny); nowa księgarnia od razu wybrana. */
  async function saveBookstore(bookstore: Bookstore) {
    try {
      const created = await createBookstoreMutation.mutateAsync({ ...bookstore, id: 0 });
      selectedBookstore.value = created;
      userbook.value.idBookstore = created.id;
      showAddBookstoreModal.value = false;
      toast.add({
        severity: 'success',
        summary: 'Potwierdzenie',
        detail: 'Dodano księgarnię: ' + created.name,
        life: 3000,
      });
    } catch (reason) {
      toast.add({
        severity: 'error',
        summary: 'Błąd',
        detail: UtilsService.getApiErrorMessage(reason as AxiosError, 'Nie dodano księgarni: ' + bookstore.name),
        life: 5000,
      });
    }
  }
</script>

<template>
  <BookstoreDialog
    v-model:visible="showAddBookstoreModal"
    :default-name="addBookstoreName"
    :saving="createBookstoreMutation.isPending.value"
    @save="saveBookstore"
  />
  <!-- Komputer: okno 640 px; telefon: pełny ekran ze strzałką ← i przyciskiem „Zapisz” na dole. -->
  <Dialog
    v-model:visible="visible"
    modal
    close-on-escape
    class="md:w-160"
    :pt="{
      root: {
        class:
          'max-md:m-0! max-md:h-dvh! max-md:max-h-none! max-md:w-screen! max-md:max-w-none! max-md:rounded-none! max-md:border-0!',
      },
      header: { class: 'items-start! border-b border-surface-200 max-md:px-2! max-md:py-2! dark:border-surface-700' },
      content: { class: 'pt-5!' },
      footer: { class: 'border-t border-surface-200 pt-3! dark:border-surface-700' },
      pcCloseButton: { root: { class: 'max-md:hidden!' } },
    }"
    @hide="onDialogHide"
  >
    <template #header>
      <div class="flex min-w-0 items-start gap-3">
        <Button
          icon="pi pi-arrow-left"
          text
          rounded
          severity="secondary"
          class="h-11 w-11 shrink-0 md:hidden"
          aria-label="Wstecz"
          @click="cancel"
        />
        <img
          v-if="book"
          :src="bookCover"
          alt=""
          class="h-18 w-12 shrink-0 rounded-md border border-surface-200 object-cover md:h-21 md:w-14 dark:border-surface-700"
        />
        <div class="flex min-w-0 flex-col gap-1">
          <span class="text-xs font-semibold uppercase tracking-wider text-surface-600 dark:text-surface-400">
            {{ isEdit ? 'Edytuj pozycję na półce' : 'Dodaj na półkę' }}
          </span>
          <h2 class="line-clamp-2 text-lg font-bold leading-tight text-surface-900 md:text-xl dark:text-surface-0">
            {{ book?.title ?? 'Wczytywanie…' }}
          </h2>
          <p v-if="book" class="truncate text-sm text-surface-700 dark:text-surface-300">
            {{ bookAuthors
            }}<template v-if="bookSeries">
              · <span class="text-primary-700 dark:text-primary-300">{{ bookSeries }}</span></template
            >
          </p>
        </div>
      </div>
    </template>

    <UserBookFormFields
      v-model:userbook="userbook"
      v-model:selected-bookstore="selectedBookstore"
      v-model:reading-date-from="readingDateFrom"
      v-model:reading-date-to="readingDateTo"
      :bookstores="bookstoresData ?? []"
      :ownership-pill-options="ownershipPillOptions"
      :edition-pill-options="editionPillOptions"
      :show-error-bookstore="showErrorBookstore()"
      :show-error-ownership="showErrorOwnership()"
      :show-error-edition-type="showErrorEditionType()"
      :show-error-reading-status="showErrorReadingStatus()"
      :show-error-date-from="showErrorDateFrom()"
      :show-error-date-to="showErrorDateTo()"
      :show-error-duplicate-status="showErrorDuplicateStatus()"
      :duplicate-status-message="duplicateStatusMessage"
      :read-to-error-message="getReadToMessage"
      :loading-bookstore="loadingBookstore"
      :audiobook-availability="audiobookAvailability"
      :loading-audiobook-availability="loadingAudiobookAvailability"
      :read-to-auto-filled="readToAutoFilled"
      @bookstore-change="userbook.idBookstore = selectedBookstore ? selectedBookstore.id : 0"
      @add-bookstore="openAddBookstore"
    />

    <template #footer>
      <div class="flex w-full items-center gap-2">
        <template v-if="deletable && isEdit">
          <Button
            icon="pi pi-trash"
            outlined
            severity="danger"
            class="h-12 w-12 shrink-0 md:hidden"
            aria-label="Usuń z półki"
            @click="requestDelete"
          />
          <Button
            label="Usuń z półki"
            icon="pi pi-trash"
            text
            severity="danger"
            class="hidden md:inline-flex"
            @click="requestDelete"
          />
        </template>
        <span class="hidden flex-1 md:block" />
        <Button label="Anuluj" text severity="secondary" class="hidden md:inline-flex" @click="cancel" />
        <Button label="Zapisz" icon="pi pi-check" class="max-md:h-12 max-md:flex-1" @click="submit" />
      </div>
    </template>
  </Dialog>
</template>
