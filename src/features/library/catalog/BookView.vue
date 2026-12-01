<script setup lang="ts">
  import { useQueryClient } from '@tanstack/vue-query';
  import { useRoute } from 'vue-router';
  import { computed, nextTick, onMounted, ref, watch } from 'vue';
  import OfficeButton from '@/components/OfficeButton.vue';
  import router from '@/router';
  import { useToast } from 'primevue/usetoast';
  import type { Author, Book, Category, Series, UserBook } from '@/features/library/shelf/types';
  import TheMenuLibrary from '@/features/library/_shared/TheMenuLibrary.vue';
  import MainPageShell from '@/components/layout/MainPageShell.vue';
  import AddDialog from '@/components/AddDialog.vue';
  import BookFormFields from '@/features/library/catalog/BookFormFields.vue';
  import BookUrlLookupPanel from '@/features/library/catalog/BookUrlLookupPanel.vue';
  import OfficeIconButton from '@/components/OfficeIconButton.vue';
  import ConfirmationDialog from '@/components/ConfirmationDialog.vue';
  import AddEditUserBookDialog from '@/features/library/shelf/AddEditUserBookDialog.vue';
  import { ListBulletIcon } from '@heroicons/vue/24/outline';
  import type { AxiosError } from 'axios';
  import { libraryKeys } from '@/features/library/_shared/queryKeys';
  import { useBookQuery, useCategoriesQuery } from '@/features/library/catalog/queries/useBooksQueries';
  import {
    useCreateBookMutation,
    useCreateCategoryMutation,
    useFetchBookFromUrlMutation,
    useUpdateBookMutation,
  } from '@/features/library/catalog/queries/useBooksMutations';
  import BookTextSearchPanel from '@/features/library/catalog/BookTextSearchPanel.vue';
  import { useBookTextSearch } from '@/features/library/catalog/useBookTextSearch';
  import { readBookImportQuery, readReturnTo } from '@/features/library/catalog/bookImportRoute';
  import type { BookShelfHints } from '@/features/library/catalog/types';
  import { useSeriesListQuery } from '@/features/library/series/queries/useSeriesQueries';
  import { useCreateSeriesMutation } from '@/features/library/series/queries/useSeriesMutations';
  import { useAuthorsListQuery } from '@/features/library/authors/queries/useAuthorsQueries';
  import { useCreateAuthorMutation } from '@/features/library/authors/queries/useAuthorsMutations';
  import { useCreateUserbookMutation } from '@/features/library/shelf/queries/useUserbooksMutations';
  import { cloneBook } from '@/features/library/_shared/cloneEntities';
  import { UtilsService } from '@/service/UtilsService';

  const route = useRoute();
  const toast = useToast();
  const queryClient = useQueryClient();

  const isEdit = ref<boolean>(false);
  const routeBookId = computed(() => Number(route.params.bookId as string));

  const { data: authorsData, isLoading: loadingAuthors } = useAuthorsListQuery();
  const { data: seriesData, isLoading: loadingSeries } = useSeriesListQuery();
  const { data: categoriesData, isLoading: loadingCategories } = useCategoriesQuery();
  const { data: bookData, isFetching: loadingBook } = useBookQuery(
    routeBookId,
    computed(() => isEdit.value)
  );

  const authors = computed<Author[]>(() => authorsData.value ?? []);
  const seriesList = computed<Series[]>(() => seriesData.value ?? []);
  const categories = computed<Category[]>(() => categoriesData.value ?? []);

  const createBookMutation = useCreateBookMutation();
  const updateBookMutation = useUpdateBookMutation();
  const createCategoryMutation = useCreateCategoryMutation();
  const { mutateAsync: fetchBookFromUrl, isPending: searchBookLoading } = useFetchBookFromUrlMutation();
  const createSeriesMutation = useCreateSeriesMutation();
  const createAuthorMutation = useCreateAuthorMutation();
  const createUserbookMutation = useCreateUserbookMutation();

  const selectedAuthors = ref<Author[]>([]);
  const selectedSeries = ref<Series | null>(null);
  const selectedCategories = ref<Category[]>([]);

  function emptyBook(): Book {
    return {
      id: 0,
      series: null,
      authors: [],
      categories: [],
      title: '',
      description: '',
      cover: '',
      bookInSeriesNo: '',
    };
  }

  const book = ref<Book>(emptyBook());

  const btnShowBusy = ref<boolean>(false);
  const btnSaveDisabled = ref<boolean>(false);

  const isSaveBtnDisabled = computed(() => {
    return loadingBook.value || loadingSeries.value || loadingAuthors.value || btnSaveDisabled.value;
  });
  //
  //AUTO COMPLETE
  //
  //AUTHOR
  const filteredAuthors = ref<Author[]>();
  const searchAuthor = (event: { query: string }) => {
    filteredAuthors.value = authors.value.filter((author: Author) => {
      return (
        author.lastName.toLowerCase().includes(event.query.toLowerCase()) ||
        author.firstName.toLowerCase().includes(event.query.toLowerCase())
      );
    });
  };
  watch(selectedAuthors, (newAuthors: Author[] | []) => {
    book.value.authors = newAuthors;
  });

  //SERIES
  const filteredSeries = ref<Series[]>();
  const searchSeries = (event: { query: string }) => {
    filteredSeries.value = seriesList.value.filter((series: Series) => {
      return series.title.toLowerCase().includes(event.query.toLowerCase());
    });
  };
  watch(selectedSeries, (newSeries: Series | null) => {
    book.value.series = newSeries;
  });

  //CATEGORY
  const filteredCategories = ref<Category[]>();
  const searchCategory = (event: { query: string }) => {
    filteredCategories.value = categories.value.filter((cat: Category) => {
      return cat.name.toLowerCase().includes(event.query.toLowerCase());
    });
  };
  watch(selectedCategories, (newCategory: Category[] | []) => {
    book.value.categories = newCategory;
  });

  function findExistingCategory(category: Category): Category | undefined {
    return categories.value.find(
      (cat: Category) =>
        (category.id > 0 && cat.id === category.id) || cat.name.toLowerCase() === category.name.toLowerCase()
    );
  }

  function mapToExistingCategories(categoriesToMap: Category[]): Category[] {
    const matched: Category[] = [];
    const skippedNames: string[] = [];

    for (const category of categoriesToMap) {
      const existing = findExistingCategory(category);
      if (existing) {
        if (!matched.some((cat: Category) => cat.id === existing.id)) {
          matched.push(existing);
        }
      } else if (category.name) {
        skippedNames.push(category.name);
      }
    }

    if (skippedNames.length > 0) {
      toast.add({
        severity: 'warn',
        summary: 'Kategorie',
        detail: `Pominięto nieistniejące kategorie: ${skippedNames.join(', ')}`,
        life: 5000,
      });
    }

    return matched;
  }

  function findExistingAuthor(author: Author): Author | undefined {
    if (author.id > 0) {
      return authors.value.find((a: Author) => a.id === author.id);
    }
    return authors.value.find(
      (a: Author) =>
        a.firstName.toLowerCase() === author.firstName.toLowerCase() &&
        a.lastName.toLowerCase() === author.lastName.toLowerCase()
    );
  }

  function findExistingSeries(series: Series): Series | undefined {
    if (series.id > 0) {
      return seriesList.value.find((s: Series) => s.id === series.id);
    }
    return seriesList.value.find((s: Series) => s.title.toLowerCase() === series.title.toLowerCase());
  }

  const showAddModal = ref(false);
  const showAddSeriesModal = ref(false);

  type UrlSearchPendingItem = { kind: 'series'; series: Series } | { kind: 'author'; author: Author };

  const urlSearchPendingQueue = ref<UrlSearchPendingItem[]>([]);
  const addAuthorFromUrlFlow = ref(false);
  const addAuthorPrefillFirstName = ref('');
  const addAuthorPrefillLastName = ref('');
  const addSeriesFromUrlFlow = ref(false);
  const addSeriesPrefillTitle = ref('');
  const addSeriesPrefillUrl = ref('');

  function clearUrlSearchFlow() {
    urlSearchPendingQueue.value = [];
    addAuthorFromUrlFlow.value = false;
    addSeriesFromUrlFlow.value = false;
    addAuthorPrefillFirstName.value = '';
    addAuthorPrefillLastName.value = '';
    addSeriesPrefillTitle.value = '';
    addSeriesPrefillUrl.value = '';
  }

  function openAddAuthorModal() {
    clearUrlSearchFlow();
    showAddModal.value = true;
  }

  function openAddSeriesModal() {
    clearUrlSearchFlow();
    showAddSeriesModal.value = true;
  }

  async function processNextUrlSearchPending() {
    if (urlSearchPendingQueue.value.length === 0) {
      clearUrlSearchFlow();
      return;
    }

    const item = urlSearchPendingQueue.value[0];
    await nextTick();

    if (item.kind === 'series') {
      addSeriesFromUrlFlow.value = true;
      addAuthorFromUrlFlow.value = false;
      addSeriesPrefillTitle.value = item.series.title;
      addSeriesPrefillUrl.value = item.series.url ?? '';
      showAddModal.value = false;
      showAddSeriesModal.value = true;
    } else {
      addAuthorFromUrlFlow.value = true;
      addSeriesFromUrlFlow.value = false;
      addAuthorPrefillFirstName.value = item.author.firstName;
      addAuthorPrefillLastName.value = item.author.lastName;
      showAddSeriesModal.value = false;
      showAddModal.value = true;
    }
  }

  function advanceUrlSearchQueue() {
    addAuthorFromUrlFlow.value = false;
    addSeriesFromUrlFlow.value = false;
    urlSearchPendingQueue.value.shift();
    showAddModal.value = false;
    showAddSeriesModal.value = false;
    nextTick(() => processNextUrlSearchPending());
  }

  function cancelAddAuthor() {
    showAddModal.value = false;
  }

  function cancelAddSeries() {
    showAddSeriesModal.value = false;
  }

  watch(showAddModal, visible => {
    if (!visible && addAuthorFromUrlFlow.value) {
      advanceUrlSearchQueue();
    }
  });

  watch(showAddSeriesModal, visible => {
    if (!visible && addSeriesFromUrlFlow.value) {
      advanceUrlSearchQueue();
    }
  });

  function buildUrlSearchPendingQueue(bookByUrl: Book): UrlSearchPendingItem[] {
    const queue: UrlSearchPendingItem[] = [];

    if (bookByUrl.series?.title) {
      const existingSeries = findExistingSeries(bookByUrl.series);
      if (!existingSeries) {
        queue.push({ kind: 'series', series: bookByUrl.series });
      }
    }

    for (const author of bookByUrl.authors ?? []) {
      const existingAuthor = findExistingAuthor(author);
      if (!existingAuthor && (author.firstName || author.lastName)) {
        queue.push({ kind: 'author', author });
      }
    }

    return queue;
  }

  async function applyBookFromSearch(bookByUrl: Book) {
    book.value = cloneBook(bookByUrl);
    selectedCategories.value = mapToExistingCategories(bookByUrl.categories);

    if (bookByUrl.series?.title) {
      selectedSeries.value = findExistingSeries(bookByUrl.series) ?? null;
    } else {
      selectedSeries.value = null;
    }

    const matchedAuthors: Author[] = [];
    for (const author of bookByUrl.authors ?? []) {
      const existing = findExistingAuthor(author);
      if (existing && !matchedAuthors.some((a: Author) => a.id === existing.id)) {
        matchedAuthors.push(existing);
      }
    }
    selectedAuthors.value = matchedAuthors;

    urlSearchPendingQueue.value = buildUrlSearchPendingQueue(bookByUrl);
    if (urlSearchPendingQueue.value.length > 0) {
      await processNextUrlSearchPending();
    }
  }

  //
  //SAVE
  //
  function saveBook() {
    submitted.value = true;
    if (isEdit.value) {
      editBook();
    } else {
      newBook();
    }
  }

  //
  //---------------------------------------------------------NEW BOOK----------------------------------------------
  //
  async function newBook() {
    if (isNotValid()) {
      showError('Uzupełnij brakujące elementy');
    } else {
      btnSaveDisabled.value = true;
      btnShowBusy.value = true;
      book.value.authors = selectedAuthors.value;
      book.value.categories = selectedCategories.value;
      book.value.series = selectedSeries.value;
      try {
        const savedBook = await createBookMutation.mutateAsync(book.value);
        toast.add({
          severity: 'success',
          summary: 'Potwierdzenie',
          detail: 'Zapisano książkę: ' + savedBook.title,
          life: 3000,
        });
        btnShowBusy.value = false;
        savedBookId.value = savedBook.id;
        savedBookTitle.value = savedBook.title;
        showAddToShelfConfirmation.value = true;
      } catch (reason) {
        const axiosError = reason as AxiosError;
        if (axiosError.response?.status === 409) {
          toast.add({
            severity: 'warn',
            summary: 'Info',
            detail: 'Książka już istnieje w bazie danych.',
            life: 5000,
          });
        } else {
          toast.add({
            severity: 'error',
            summary: axiosError?.message,
            detail: 'Błąd podczas dodawania książki.',
            life: 5000,
          });
        }
      } finally {
        btnSaveDisabled.value = false;
        btnShowBusy.value = false;
        submitted.value = false;
      }
    }
  }

  //
  //-----------------------------------------------------EDIT BOOK------------------------------------------------
  //
  async function editBook() {
    if (isNotValid()) {
      showError('Uzupełnij brakujące elementy');
    } else {
      btnSaveDisabled.value = true;
      book.value.authors = selectedAuthors.value;
      book.value.categories = selectedCategories.value;
      book.value.series = selectedSeries.value;
      try {
        await updateBookMutation.mutateAsync(book.value);
        toast.add({
          severity: 'success',
          summary: 'Potwierdzenie',
          detail: 'Zaaktualizowano książkę: ' + book.value?.title,
          life: 3000,
        });
        setTimeout(() => {
          leaveForm();
        }, 3000);
      } catch (reason) {
        const axiosError = reason as AxiosError;
        toast.add({
          severity: 'error',
          summary: axiosError?.message,
          detail: 'Błąd podczas edycji książki.',
          life: 5000,
        });
        btnSaveDisabled.value = false;
      }
    }
  }

  //
  //--------------------------------------------RETURN TO (asystent AI, półka)----------------------------------------
  //
  /** Strona, z której otwarto formularz (`?returnTo=`); null = zwykłe wejście, po zapisie lista książek. */
  const returnTo = ref<string | null>(null);

  function captureReturnTo() {
    returnTo.value = readReturnTo(route.query);
  }

  /** „Wróć” i koniec zapisu: na stronę, z której przyszedł użytkownik, albo na listę książek. */
  function leaveForm() {
    void router.push(returnTo.value ?? { name: 'Books' });
  }

  //---------------------------------------------MOUNTED--------------------------------------------
  onMounted(() => {
    captureReturnTo();
    isEdit.value = route.params.isEdit === 'true';
    const bookId = routeBookId.value;
    if (!isEdit.value && bookId === -1) {
      book.value = {} as Book;
      selectedAuthors.value = book.value.authors;
      selectedCategories.value = mapToExistingCategories(book.value.categories);
      selectedSeries.value = book.value.series;
    }
    void consumeImportQuery();
  });

  function applyLoadedBook() {
    const data = bookData.value;
    if (isEdit.value && data) {
      book.value = cloneBook(data);
      selectedAuthors.value = [...book.value.authors];
      selectedCategories.value = mapToExistingCategories(book.value.categories);
      selectedSeries.value = book.value.series ? { ...book.value.series } : null;
    }
  }

  watch(() => bookData.value, applyLoadedBook);
  //
  //--------------------------------------------------AUTHOR
  //

  async function saveAuthor(firstName: string, lastName: string) {
    if (firstName.length === 0 || lastName.length === 0) {
      showError('Uzupełnij brakujące elementy');
      return;
    }

    try {
      const newAuthor = await createAuthorMutation.mutateAsync({
        id: 0,
        firstName: firstName,
        lastName: lastName,
      });
      queryClient.setQueryData<Author[]>(libraryKeys.authors.list(), old => [...(old ?? []), newAuthor]);

      toast.add({
        severity: 'success',
        summary: 'Potwierdzenie',
        detail: 'Dodano autora: ' + firstName + ' ' + lastName,
        life: 3000,
      });

      if (addAuthorFromUrlFlow.value) {
        if (!selectedAuthors.value.some((a: Author) => a.id === newAuthor.id)) {
          selectedAuthors.value = [...selectedAuthors.value, newAuthor];
        }
        advanceUrlSearchQueue();
      } else {
        showAddModal.value = false;
      }
    } catch (reason) {
      const axiosError = reason as AxiosError;
      toast.add({
        severity: 'error',
        summary: axiosError?.message,
        detail: 'Nie dodano autora: ' + firstName + ' ' + lastName,
        life: 5000,
      });
    }
  }

  //
  //--------------------------------------------------SERIES
  //

  async function saveSeries(title: string, url: string) {
    if (title.length === 0 || url.length === 0) {
      showError('Uzupełnij brakujące elementy');
      return;
    }

    try {
      const newSeries = await createSeriesMutation.mutateAsync({
        id: 0,
        title: title,
        description: '',
        url: url,
        checkDate: null,
        hasNewBooks: false,
      });
      queryClient.setQueryData<Series[]>(libraryKeys.series.list(), old => [...(old ?? []), newSeries]);

      toast.add({
        severity: 'success',
        summary: 'Potwierdzenie',
        detail: 'Dodano serię: ' + title,
        life: 3000,
      });

      if (addSeriesFromUrlFlow.value) {
        selectedSeries.value = newSeries;
        advanceUrlSearchQueue();
      } else {
        showAddSeriesModal.value = false;
      }
    } catch (reason) {
      const axiosError = reason as AxiosError;
      toast.add({
        severity: 'error',
        summary: axiosError?.message,
        detail: 'Nie dodano serii: ' + title,
        life: 5000,
      });
    }
  }

  //
  //--------------------------------------------------CATEGORY
  //
  const showAddCategoryModal = ref(false);
  const showAddToShelfConfirmation = ref(false);
  const showUserbookDialog = ref(false);
  const savedBookId = ref(0);
  const savedBookTitle = ref('');
  const addToShelfMessage = computed(() => `Czy chcesz od razu dodać książkę <b>${savedBookTitle.value}</b> na półkę?`);

  function cancelAddToShelf() {
    showAddToShelfConfirmation.value = false;
    resetForm();
    if (returnTo.value) leaveForm();
  }

  function confirmAddToShelf() {
    showAddToShelfConfirmation.value = false;
    showUserbookDialog.value = true;
  }

  async function submitAddUserbook(newUserbook: UserBook) {
    showUserbookDialog.value = false;
    if (newUserbook) {
      await createUserbookMutation
        .mutateAsync(newUserbook)
        .then(() => {
          toast.add({
            severity: 'success',
            summary: 'Potwierdzenie',
            detail: 'Dodano książkę na półkę: ' + newUserbook.book?.title,
            life: 3000,
          });
        })
        .catch((error: AxiosError) => {
          toast.add({
            severity: 'error',
            summary: 'Błąd',
            detail: UtilsService.getApiErrorMessage(
              error,
              'Nie udało się dodać książki na półkę: ' + newUserbook.book?.title
            ),
            life: 5000,
          });
        });
    }
    resetForm();
    if (returnTo.value) leaveForm();
  }

  function onUserbookCancel() {
    showUserbookDialog.value = false;
    resetForm();
    if (returnTo.value) leaveForm();
  }

  async function saveCategory(name: string) {
    showAddCategoryModal.value = false;
    if (name.length === 0) {
      showError('Uzupełnij brakujące elementy');
    } else {
      try {
        const newCategory = await createCategoryMutation.mutateAsync({
          id: 0,
          name: name,
        });
        queryClient.setQueryData<Category[]>(libraryKeys.categories.list(), old => [...(old ?? []), newCategory]);
        toast.add({
          severity: 'success',
          summary: 'Potwierdzenie',
          detail: 'Dodano kategorię: ' + name,
          life: 3000,
        });
      } catch (reason) {
        const axiosError = reason as AxiosError;
        toast.add({
          severity: 'error',
          summary: axiosError?.message,
          detail: 'Nie dodano kategorii: ' + name,
          life: 5000,
        });
      }
    }
  }

  //
  //----------------------------------------------SEARCH---------------------------------------------
  //
  const searchUrl = ref<string>('');
  const btnSearchShowError = ref<boolean>(false);
  const btnSearchShowBusy = ref<boolean>(false);
  const btnSearchShowOk = ref<boolean>(false);
  const btnSearchDisabled = ref<boolean>(false);

  const NO_SHELF_HINTS: BookShelfHints = { editionType: null, ownershipStatus: null };
  /** Podpowiedzi z wyszukiwania zdaniem - wartości domyślne formularza półki po zapisaniu książki. */
  const shelfHints = ref<BookShelfHints>(NO_SHELF_HINTS);
  /** Adres aktualnie importowanej książki (spinner przy właściwym kandydacie / tomie). */
  const importingUrl = ref<string | null>(null);

  async function findBook(ai: boolean = false) {
    submittedSearch.value = true;
    if (isSearchNotValid()) {
      resetForm();
      showError('Uzupełnij brakujące elementy');
      btnSearchShowError.value = true;
      setTimeout(() => (btnSearchShowError.value = false), 5000);
    } else {
      await importBookFromUrl(searchUrl.value, ai);
    }
  }

  /**
   * Wspólna ścieżka importu po URL: pole „Import z URL”, kandydat z wyszukiwania zdaniem
   * i „Dodaj do biblioteki” przy tomie cyklu. Wypełnia formularz książki.
   */
  async function importBookFromUrl(url: string, ai: boolean = false, hints: BookShelfHints = NO_SHELF_HINTS) {
    if (btnSearchDisabled.value) return;
    resetForm();
    shelfHints.value = hints;
    btnSearchDisabled.value = true;
    importingUrl.value = url;
    try {
      const bookByUrl = await fetchBookFromUrl({ url, ai });
      if (bookByUrl == null) {
        changeStatusSearchIcon(false, false, true);
        setTimeout(() => changeStatusSearchIcon(false, false, false), 8000);
        toast.add({
          severity: 'info',
          summary: 'Informacja',
          detail: 'Nie znaleziono książki.',
          life: 3500,
        });
      } else {
        changeStatusSearchIcon(false, true, false);
        setTimeout(() => changeStatusSearchIcon(false, false, false), 8000);
        await applyBookFromSearch(bookByUrl);
      }
    } catch {
      toast.add({
        severity: 'error',
        summary: 'Błąd',
        detail: 'Błąd podczas wyszukiwania książki...',
        life: 3500,
      });
    } finally {
      btnSearchDisabled.value = false;
      importingUrl.value = null;
    }
  }

  function resetForm() {
    book.value = emptyBook();
    selectedAuthors.value = [];
    selectedCategories.value = [];
    selectedSeries.value = null;
    clearUrlSearchFlow();
    shelfHints.value = NO_SHELF_HINTS;
    submitted.value = false;
    btnSaveDisabled.value = false;
  }

  //
  //----------------------------------------------TEXT SEARCH----------------------------------------
  //
  const {
    text: searchText,
    response: textSearchResponse,
    loading: textSearchLoading,
    shelfHints: textSearchShelfHints,
    search: searchBookByText,
    image: imageSearch,
    searchImage: searchBookByImage,
  } = useBookTextSearch({ blocked: () => btnSearchDisabled.value });

  function findBookByText(text: string) {
    void searchBookByText(text);
  }

  /** Wybrany kandydat albo tom cyklu: ten sam import po URL co w panelu „Import z URL”. */
  function importFromTextSearch(url: string) {
    void importBookFromUrl(url, false, { ...textSearchShelfHints.value });
  }

  /** Słowniki muszą być wczytane przed importem - inaczej istniejący autor / cykl trafi do okna „Dodaj”. */
  function whenDictionariesLoaded(): Promise<void> {
    const loaded = () => !loadingAuthors.value && !loadingSeries.value && !loadingCategories.value;
    if (loaded()) return Promise.resolve();
    return new Promise(resolve => {
      const stop = watch(loaded, isLoaded => {
        if (!isLoaded) return;
        stop();
        resolve();
      });
    });
  }

  /**
   * Import zlecony z innego widoku (`bookImportLocation`, np. tom cyklu w widoku cykli).
   * Query jest od razu czyszczone, żeby odświeżenie strony nie importowało ponownie.
   */
  async function consumeImportQuery() {
    if (isEdit.value) return;
    const request = readBookImportQuery(route.query);
    if (!request) return;
    // Zostaw tylko `returnTo` - „Wróć” ma działać także po odświeżeniu strony.
    await router.replace({ query: returnTo.value ? { returnTo: returnTo.value } : {} });
    await whenDictionariesLoaded();
    await importBookFromUrl(request.url, false, request.hints);
  }

  watch(
    () => route.query.importUrl,
    value => {
      if (!value || route.name !== 'Book') return;
      captureReturnTo();
      void consumeImportQuery();
    }
  );

  function openBookInLibrary(bookId: number) {
    void router.push({ name: 'Book', params: { isEdit: 'true', bookId } });
  }

  // Ten sam komponent obsługuje „nową” i „edycję”: przejście między nimi (np. „Otwórz w bibliotece”
  // przy tomie cyklu, „wstecz” w przeglądarce) nie montuje widoku ponownie, więc `onMounted` nie wystarcza.
  watch(
    () => [route.params.isEdit, route.params.bookId],
    () => {
      if (route.name !== 'Book') return;
      captureReturnTo();
      isEdit.value = route.params.isEdit === 'true';
      textSearchResponse.value = null;
      resetForm();
      // Książka z cache Query nie wywoła ponownie watchera `bookData`, więc wgraj ją od razu.
      applyLoadedBook();
    }
  );

  function changeStatusSearchIcon(busy: boolean, saved: boolean, error: boolean) {
    btnSearchShowBusy.value = busy;
    btnSearchShowError.value = error;
    btnSearchShowOk.value = saved;
  }

  //
  //------------------------------------------------ERROR----------------------------------------------------------
  //
  const submitted = ref(false);
  const submittedSearch = ref(false);

  const showError = (msg: string) => {
    toast.add({
      severity: 'error',
      summary: 'Error Message',
      detail: msg,
      life: 3000,
    });
  };
  const isSearchNotValid = () => {
    return showErrorUrl();
  };
  const isNotValid = () => {
    return showErrorTitle() || showErrorAuthor() || showErrorCategory() || showErrorCover();
  };
  const showErrorUrl = () => {
    return submittedSearch.value && searchUrl.value.length === 0;
  };
  const showErrorTitle = () => {
    return submitted.value && book.value.title.length === 0;
  };
  const showErrorAuthor = () => {
    return submitted.value && book.value.authors.length === 0;
  };
  const showErrorCategory = () => {
    return submitted.value && book.value.categories.length === 0;
  };
  const showErrorCover = () => {
    return submitted.value && !!book.value.cover && book.value.cover.length === 0;
  };
</script>

<template>
  <AddDialog
    v-model:visible="showAddModal"
    label2="Nazwisko:"
    msg="Dodaj autora"
    label1="Imię:"
    :value1="addAuthorPrefillFirstName"
    :value2="addAuthorPrefillLastName"
    @save="saveAuthor"
    @cancel="cancelAddAuthor"
  />
  <AddDialog
    v-model:visible="showAddSeriesModal"
    msg="Dodaj serię"
    label1="Tytuł:"
    label2="URL:"
    :value1="addSeriesPrefillTitle"
    :value2="addSeriesPrefillUrl"
    @save="saveSeries"
    @cancel="cancelAddSeries"
  />
  <AddDialog
    v-model:visible="showAddCategoryModal"
    msg="Dodaj kategorię"
    label1="Nazwa:"
    @save="saveCategory"
    @cancel="showAddCategoryModal = false"
  />
  <ConfirmationDialog
    v-model:visible="showAddToShelfConfirmation"
    :msg="addToShelfMessage"
    label="Dodaj na półkę"
    @save="confirmAddToShelf"
    @cancel="cancelAddToShelf"
  />
  <AddEditUserBookDialog
    v-model:visible="showUserbookDialog"
    :id-book="savedBookId"
    :default-edition-type="shelfHints.editionType"
    :default-ownership-status="shelfHints.ownershipStatus"
    @save="submitAddUserbook"
    @cancel="onUserbookCancel"
  />

  <MainPageShell>
    <template #top>
      <TheMenuLibrary />
    </template>

    <div class="min-h-0 w-full bg-surface-100 px-4 py-6 dark:bg-surface-950 sm:py-8">
      <form class="mx-auto max-w-6xl" @submit.stop.prevent="saveBook">
        <div
          class="rounded-xl border border-surface-200 bg-surface-0 p-6 shadow-xs dark:border-surface-700 dark:bg-surface-800 dark:shadow-none sm:p-8"
        >
          <div class="mb-8 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <h1
              class="min-w-0 flex-1 text-left text-2xl font-medium tracking-tight text-surface-900 dark:text-surface-0 sm:text-3xl"
            >
              {{ isEdit ? `Edycja książki: ${book?.title}` : 'Nowa książka' }}
            </h1>
            <div class="flex shrink-0 items-center gap-2 sm:justify-end">
              <OfficeIconButton
                title="Powrót do listy książek"
                class="text-orange-500"
                @click="() => $router.push({ name: 'Books' })"
              >
                <template #icon>
                  <ListBulletIcon aria-hidden="true" />
                </template>
              </OfficeIconButton>
              <ProgressSpinner v-if="loadingBook" class="h-8 w-8 [&>svg]:h-8 [&>svg]:w-8" stroke-width="5" />
            </div>
          </div>

          <BookTextSearchPanel
            v-if="!isEdit"
            v-model:text="searchText"
            :response="textSearchResponse"
            :loading="textSearchLoading"
            :import-loading="searchBookLoading"
            :importing-url="importingUrl"
            :image="imageSearch"
            @search="findBookByText"
            @search-image="searchBookByImage"
            @import-url="importFromTextSearch"
            @open-book="openBookInLibrary"
          />

          <BookUrlLookupPanel
            v-if="!isEdit"
            v-model:search-url="searchUrl"
            :show-error-url="showErrorUrl()"
            :loading="searchBookLoading"
            :btn-disabled="btnSearchDisabled"
            @search="findBook()"
            @search-ai="findBook(true)"
          />

          <BookFormFields
            v-model:book="book"
            v-model:selected-authors="selectedAuthors"
            v-model:selected-series="selectedSeries"
            v-model:selected-categories="selectedCategories"
            :filtered-authors="filteredAuthors"
            :filtered-series="filteredSeries"
            :filtered-categories="filteredCategories"
            :show-error-title="showErrorTitle()"
            :show-error-author="showErrorAuthor()"
            :show-error-category="showErrorCategory()"
            :show-error-cover="showErrorCover()"
            :loading-authors="loadingAuthors"
            :loading-series="loadingSeries"
            :loading-categories="loadingCategories"
            @search-author="searchAuthor"
            @search-series="searchSeries"
            @search-category="searchCategory"
            @add-author="openAddAuthorModal"
            @add-series="openAddSeriesModal"
            @add-category="showAddCategoryModal = true"
          />

          <div class="mt-8 flex flex-row justify-end gap-2">
            <OfficeButton
              v-if="returnTo"
              text="Wróć"
              type="button"
              btn-type="office-regular"
              title="Zamknij bez zapisywania i wróć na poprzednią stronę"
              @click="leaveForm"
            />
            <OfficeButton v-if="!isEdit" text="Reset" type="button" btn-type="office-regular" @click="resetForm()" />
            <OfficeButton
              text="zapisz"
              btn-type="office-save"
              type="submit"
              :loading="btnShowBusy"
              :btn-disabled="isSaveBtnDisabled"
            />
          </div>
        </div>
      </form>
    </div>
  </MainPageShell>
</template>

<style scoped></style>
