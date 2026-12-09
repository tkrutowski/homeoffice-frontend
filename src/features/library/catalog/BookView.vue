<script setup lang="ts">
  import { useQueryClient } from '@tanstack/vue-query';
  import { useRoute } from 'vue-router';
  import { computed, nextTick, onMounted, ref, watch } from 'vue';
  import router from '@/router';
  import { useToast } from 'primevue/usetoast';
  import type { Author, Book, Category, Series, UserBook } from '@/features/library/shelf/types';
  import TheMenuLibrary from '@/features/library/_shared/TheMenuLibrary.vue';
  import MainPageShell from '@/components/layout/MainPageShell.vue';
  import CategoryDialog from '@/features/library/catalog/CategoryDialog.vue';
  import AddEditSeriesDialog from '@/features/library/series/AddEditSeriesDialog.vue';
  import AuthorDialog from '@/features/library/authors/AuthorDialog.vue';
  import BookFormFields from '@/features/library/catalog/BookFormFields.vue';
  import AddEditUserBookDialog from '@/features/library/shelf/AddEditUserBookDialog.vue';
  import DeleteBookConfirm from '@/features/library/catalog/DeleteBookConfirm.vue';
  import { usePageImageDrop } from '@/features/library/catalog/usePageImageDrop';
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
  import { useBookDetails } from '@/features/library/catalog/useBookDetails';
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
  /** Tekst, z którego podzielono imię / nazwisko (podpowiedź „sprawdź podział” w oknie autora). */
  const addAuthorSourceText = ref('');
  const addSeriesFromUrlFlow = ref(false);
  const addSeriesPrefillTitle = ref('');
  const addSeriesPrefillUrl = ref('');

  function clearUrlSearchFlow() {
    urlSearchPendingQueue.value = [];
    addAuthorFromUrlFlow.value = false;
    addSeriesFromUrlFlow.value = false;
    addAuthorPrefillFirstName.value = '';
    addAuthorPrefillLastName.value = '';
    addAuthorSourceText.value = '';
    addSeriesPrefillTitle.value = '';
    addSeriesPrefillUrl.value = '';
  }

  /** „＋ Dodaj autora „Jan Kowalski”” z podpowiedzi: ostatni wyraz to nazwisko, reszta to imię. */
  function openAddAuthorModal(text = '') {
    clearUrlSearchFlow();
    const words = text.trim().split(/\s+/).filter(Boolean);
    addAuthorPrefillLastName.value = words.length ? words[words.length - 1] : '';
    addAuthorPrefillFirstName.value = words.slice(0, -1).join(' ');
    addAuthorSourceText.value = text.trim();
    showAddModal.value = true;
  }

  function openAddSeriesModal(text = '') {
    clearUrlSearchFlow();
    addSeriesPrefillTitle.value = text.trim();
    showAddSeriesModal.value = true;
  }

  const addCategoryPrefill = ref('');
  function openAddCategoryModal(text = '') {
    addCategoryPrefill.value = text.trim();
    showAddCategoryModal.value = true;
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
      addAuthorSourceText.value = `${item.author.firstName} ${item.author.lastName}`.trim();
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
        if (addToShelfAfterSave.value) {
          showUserbookDialog.value = true;
        } else {
          resetForm();
          if (returnTo.value) leaveForm();
        }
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
    // Książka z cache Query (np. otwarta wcześniej w karcie książki) nie wywoła watchera `bookData`.
    applyLoadedBook();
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

  /** Z okna autora (`AuthorDialog`): nazwisko wymagane, imię opcjonalne; duplikat odrzuca okno i backend. */
  async function saveAuthor(authorToAdd: Author) {
    const { firstName, lastName } = authorToAdd;
    try {
      const newAuthor = await createAuthorMutation.mutateAsync({ ...authorToAdd, id: 0 });
      queryClient.setQueryData<Author[]>(libraryKeys.authors.list(), old => [...(old ?? []), newAuthor]);

      toast.add({
        severity: 'success',
        summary: 'Potwierdzenie',
        detail: 'Dodano autora: ' + firstName + ' ' + lastName,
        life: 3000,
      });

      if (!selectedAuthors.value.some((a: Author) => a.id === newAuthor.id)) {
        selectedAuthors.value = [...selectedAuthors.value, newAuthor];
      }
      if (addAuthorFromUrlFlow.value) {
        advanceUrlSearchQueue();
      } else {
        showAddModal.value = false;
      }
    } catch (reason) {
      const axiosError = reason as AxiosError;
      toast.add({
        severity: 'error',
        summary: 'Błąd',
        detail: UtilsService.getApiErrorMessage(axiosError, `Nie dodano autora: ${firstName} ${lastName}`.trim()),
        life: 5000,
      });
    }
  }

  /** „Użyj tego autora” przy duplikacie: istniejący autor trafia do pola (w imporcie - następny krok kolejki). */
  function useExistingAuthor(existing: Author) {
    if (!selectedAuthors.value.some((a: Author) => a.id === existing.id)) {
      selectedAuthors.value = [...selectedAuthors.value, existing];
    }
    if (addAuthorFromUrlFlow.value) advanceUrlSearchQueue();
    else showAddModal.value = false;
  }

  //
  //--------------------------------------------------SERIES
  //

  /** Z okna cyklu (`AddEditSeriesDialog`): nazwa wymagana, adresy opcjonalne. */
  async function saveSeries(seriesToAdd: Series) {
    const title = seriesToAdd.title;
    try {
      const newSeries = await createSeriesMutation.mutateAsync({ ...seriesToAdd, id: 0 });
      queryClient.setQueryData<Series[]>(libraryKeys.series.list(), old => [...(old ?? []), newSeries]);

      toast.add({
        severity: 'success',
        summary: 'Potwierdzenie',
        detail: 'Dodano cykl: ' + title,
        life: 3000,
      });

      selectedSeries.value = newSeries;
      if (addSeriesFromUrlFlow.value) {
        advanceUrlSearchQueue();
      } else {
        showAddSeriesModal.value = false;
      }
    } catch (reason) {
      const axiosError = reason as AxiosError;
      toast.add({
        severity: 'error',
        summary: axiosError?.message,
        detail: 'Nie dodano cyklu: ' + title,
        life: 5000,
      });
    }
  }

  //
  //--------------------------------------------------CATEGORY
  //
  const showAddCategoryModal = ref(false);
  const showUserbookDialog = ref(false);
  const savedBookId = ref(0);

  /** „Po zapisie dodaj na półkę” - ostatni wybór zapamiętany w przeglądarce. */
  const ADD_TO_SHELF_KEY = 'bookFormAddToShelf';
  const addToShelfAfterSave = ref(localStorage.getItem(ADD_TO_SHELF_KEY) !== 'false');
  watch(addToShelfAfterSave, value => localStorage.setItem(ADD_TO_SHELF_KEY, String(value)));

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

  /** Z okna kategorii (`CategoryDialog`): duplikat odrzuca okno i backend; nowa kategoria od razu wybrana. */
  async function saveCategory(name: string) {
    try {
      const newCategory = await createCategoryMutation.mutateAsync({ id: 0, name });
      queryClient.setQueryData<Category[]>(libraryKeys.categories.list(), old => [...(old ?? []), newCategory]);
      selectCategory(newCategory);
      showAddCategoryModal.value = false;
      toast.add({ severity: 'success', summary: 'Potwierdzenie', detail: 'Dodano kategorię: ' + name, life: 3000 });
    } catch (reason) {
      toast.add({
        severity: 'error',
        summary: 'Błąd',
        detail: UtilsService.getApiErrorMessage(reason as AxiosError, 'Nie dodano kategorii: ' + name),
        life: 5000,
      });
    }
  }

  /** „Użyj tej kategorii” / podobna kategoria z okna - istniejąca trafia do pola. */
  function selectCategory(category: Category) {
    if (!selectedCategories.value.some(c => c.id === category.id)) {
      selectedCategories.value = [...selectedCategories.value, category];
    }
    showAddCategoryModal.value = false;
  }

  //
  //----------------------------------------------SEARCH---------------------------------------------
  //
  const btnSearchDisabled = ref<boolean>(false);
  /** Adres, z którego uzupełniono formularz (zwinięty pasek „Uzupełniono z …”); null = nie importowano. */
  const importedFrom = ref<string | null>(null);
  /** „Szukaj innej” - pole wyszukiwania z powrotem rozwinięte mimo uzupełnionego formularza. */
  const searchExpanded = ref(false);
  const showSearchPanel = computed(() => !isEdit.value && (!importedFrom.value || searchExpanded.value));
  const importedFromHost = computed(() => {
    if (!importedFrom.value) return '';
    try {
      return new URL(importedFrom.value).hostname.replace(/^www\./, '');
    } catch {
      return importedFrom.value;
    }
  });

  const NO_SHELF_HINTS: BookShelfHints = { editionType: null, ownershipStatus: null };
  /** Podpowiedzi z wyszukiwania zdaniem - wartości domyślne formularza półki po zapisaniu książki. */
  const shelfHints = ref<BookShelfHints>(NO_SHELF_HINTS);
  /** Adres aktualnie importowanej książki (spinner przy właściwym kandydacie / tomie). */
  const importingUrl = ref<string | null>(null);

  /**
   * Wspólna ścieżka importu po URL: adres wklejony / upuszczony w polu wyszukiwania, kandydat z wyszukiwania zdaniem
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
        toast.add({
          severity: 'info',
          summary: 'Informacja',
          detail: 'Nie znaleziono książki.',
          life: 3500,
        });
      } else {
        importedFrom.value = url;
        searchExpanded.value = false;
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
    importedFrom.value = null;
    searchExpanded.value = false;
  }

  /** „Wyczyść”: formularz i pole wyszukiwania (z odpowiedzią) od nowa. */
  function clearAll() {
    resetForm();
    searchText.value = '';
    textSearchResponse.value = null;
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

  /** Wybrany kandydat albo tom cyklu: ten sam import po URL co adres wklejony w polu wyszukiwania. */
  function importFromTextSearch(url: string) {
    void importBookFromUrl(url, false, { ...textSearchShelfHints.value });
  }

  /** Adres wklejony / upuszczony w polu wyszukiwania; `ai` = odczyt strony przez model AI. */
  function importFromLink(url: string, ai = false) {
    searchText.value = url;
    textSearchResponse.value = null;
    void importBookFromUrl(url, ai);
  }

  //
  // UPUSZCZANIE / WKLEJANIE NA CAŁĄ STRONĘ (tylko nowa książka)
  //
  const { active: pageDropActive } = usePageImageDrop({
    enabled: () => !isEdit.value && !btnSearchDisabled.value && !textSearchLoading.value,
    onImage: file => {
      searchExpanded.value = true;
      void searchBookByImage(file);
    },
    onLink: url => {
      searchExpanded.value = true;
      importFromLink(url);
    },
    onImageAddressOnly: () =>
      toast.add({
        severity: 'info',
        summary: 'Tylko adres obrazka',
        detail:
          'Przeglądarka przekazała adres obrazka, a nie sam obraz. Kliknij okładkę prawym przyciskiem, wybierz „Kopiuj grafikę” i wklej ją tutaj (Ctrl+V).',
        life: 8000,
      }),
  });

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

  /** Wynik wyszukiwania (kandydat albo tom cyklu) jest już w katalogu - karta książki (Drawer z `TheMenuLibrary`). */
  const { openBookDetails } = useBookDetails();

  // Ten sam komponent obsługuje „nową” i „edycję”: przejście między nimi (np. przejście z listy
  // do edycji, „wstecz” w przeglądarce) nie montuje widoku ponownie, więc `onMounted` nie wystarcza.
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

  //
  // NAGŁÓWEK / USUWANIE
  //
  /** Telefon „←”: wstecz w historii, gdy formularz otwarto z innej strony aplikacji; inaczej jak „Anuluj”. */
  function goBack() {
    if (window.history.state?.back) router.back();
    else leaveForm();
  }

  const deleteConfirm = ref<InstanceType<typeof DeleteBookConfirm> | null>(null);
  const onBookDeleted = () => void router.push({ name: 'Books' });

  //
  //------------------------------------------------ERROR----------------------------------------------------------
  //
  const submitted = ref(false);

  const showError = (msg: string) => {
    toast.add({
      severity: 'error',
      summary: 'Error Message',
      detail: msg,
      life: 3000,
    });
  };
  const isNotValid = () => {
    return showErrorTitle() || showErrorAuthor() || showErrorCategory() || showErrorCover();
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
  <AuthorDialog
    v-model:visible="showAddModal"
    :default-first-name="addAuthorPrefillFirstName"
    :default-last-name="addAuthorPrefillLastName"
    :source-text="addAuthorSourceText"
    :saving="createAuthorMutation.isPending.value"
    @save="saveAuthor"
    @use-existing="useExistingAuthor"
  />
  <AddEditSeriesDialog
    v-model:visible="showAddSeriesModal"
    :default-title="addSeriesPrefillTitle"
    :default-url="addSeriesPrefillUrl"
    @save="saveSeries"
    @cancel="cancelAddSeries"
  />
  <CategoryDialog
    v-model:visible="showAddCategoryModal"
    :default-name="addCategoryPrefill"
    :saving="createCategoryMutation.isPending.value"
    @save="saveCategory"
    @use-existing="selectCategory"
  />
  <AddEditUserBookDialog
    v-model:visible="showUserbookDialog"
    :id-book="savedBookId"
    :default-edition-type="shelfHints.editionType"
    :default-ownership-status="shelfHints.ownershipStatus"
    @save="submitAddUserbook"
    @cancel="onUserbookCancel"
  />
  <DeleteBookConfirm ref="deleteConfirm" @deleted="onBookDeleted" />

  <!-- Przeciąganie zdjęcia okładki / linku nad stroną (nowa książka) -->
  <div
    v-if="pageDropActive"
    class="fixed inset-0 z-1200 flex items-center justify-center bg-surface-0/85 p-6 backdrop-blur-sm dark:bg-surface-950/85"
    aria-hidden="true"
  >
    <div
      class="pointer-events-none flex max-w-md flex-col items-center gap-3 rounded-2xl border-2 border-dashed border-primary px-10 py-12 text-center"
    >
      <i class="pi pi-image text-4xl text-primary" />
      <p class="text-lg font-semibold text-surface-900 dark:text-surface-0">Upuść zdjęcie okładki albo link</p>
      <p class="text-sm text-surface-600 dark:text-surface-400">
        Ze zdjęcia znajdę książkę, z linku do jej strony od razu uzupełnię formularz.
      </p>
    </div>
  </div>

  <MainPageShell>
    <template #top>
      <TheMenuLibrary />
      <!-- Telefon: własny nagłówek zamiast paska modułu (meta `mobileFormPage`) -->
      <header
        class="flex h-14 items-center gap-1 border-b border-surface-200 bg-surface-0 px-2 md:hidden dark:border-surface-800 dark:bg-surface-900"
      >
        <Button
          icon="pi pi-arrow-left"
          text
          rounded
          severity="secondary"
          class="h-11 w-11"
          aria-label="Wstecz"
          @click="goBack"
        />
        <h1 class="min-w-0 flex-1 truncate text-[17px] font-semibold text-surface-900 dark:text-surface-0">
          {{ isEdit ? 'Edytuj książkę' : 'Nowa książka' }}
        </h1>
        <i v-if="loadingBook" class="pi pi-spin pi-spinner mr-3 text-surface-500" aria-label="Wczytywanie" />
      </header>
    </template>

    <form class="flex min-h-full flex-col" novalidate @submit.stop.prevent="saveBook">
      <div class="mx-auto flex w-full max-w-280 flex-1 flex-col gap-5 px-4 pb-6 pt-4 md:px-8 md:pt-6">
        <!-- Komputer: nagłówek -->
        <div class="hidden flex-col gap-1 md:flex">
          <button
            type="button"
            class="self-start text-sm font-semibold text-primary hover:underline"
            @click="leaveForm"
          >
            <i class="pi pi-arrow-left mr-1 text-xs" aria-hidden="true" />{{ returnTo ? 'Wróć' : 'Książki' }}
          </button>
          <div class="flex items-center gap-3">
            <h1 class="text-[1.75rem] font-bold text-surface-900 dark:text-surface-0">
              {{ isEdit ? 'Edytuj książkę' : 'Nowa książka' }}
            </h1>
            <ProgressSpinner v-if="loadingBook" class="m-0 h-6 w-6" stroke-width="6" />
          </div>
        </div>

        <!-- Uzupełnianie automatyczne (nowa książka) -->
        <BookTextSearchPanel
          v-if="showSearchPanel"
          v-model:text="searchText"
          class="mb-0!"
          url-import
          placeholder="Adres strony książki, tytuł i autor albo zdanie…"
          :response="textSearchResponse"
          :loading="textSearchLoading"
          :import-loading="searchBookLoading"
          :importing-url="importingUrl"
          :image="imageSearch"
          @search="findBookByText"
          @search-image="searchBookByImage"
          @import-url="importFromTextSearch"
          @import-link="importFromLink"
          @show-book="openBookDetails"
        />
        <section
          v-else-if="!isEdit && importedFrom"
          aria-label="Uzupełniono automatycznie"
          class="flex items-center gap-3 rounded-xl border border-green-600/30 bg-green-50 py-2 pl-3 pr-2 dark:border-green-400/25 dark:bg-green-950/40"
        >
          <i class="pi pi-check-circle text-lg text-green-700 dark:text-green-400" aria-hidden="true" />
          <span class="flex min-w-0 flex-1 flex-col">
            <span class="text-sm font-semibold text-green-900 md:text-[15px] dark:text-green-100">
              Uzupełniono z {{ importedFromHost }}<span class="hidden md:inline"> – sprawdź pola i zapisz</span>
            </span>
            <a
              :href="importedFrom"
              target="_blank"
              rel="noopener noreferrer"
              class="hidden truncate text-xs text-green-800 hover:underline md:block dark:text-green-300"
            >
              {{ importedFrom }}
            </a>
          </span>
          <Button
            :label="'Szukaj innej'"
            size="small"
            text
            class="shrink-0 text-green-800! dark:text-green-200!"
            @click="searchExpanded = true"
          />
        </section>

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
          @add-category="openAddCategoryModal"
        />
      </div>

      <!-- Pasek zapisu przyklejony do dołu -->
      <div
        class="sticky bottom-0 z-10 border-t border-surface-200 bg-surface-0 dark:border-surface-800 dark:bg-surface-900"
      >
        <div
          class="mx-auto flex w-full max-w-280 flex-wrap items-center gap-x-2 gap-y-2.5 px-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3 md:px-8 md:pb-3"
        >
          <label
            v-if="!isEdit"
            class="flex w-full cursor-pointer items-center gap-2.5 text-sm text-surface-800 md:w-auto dark:text-surface-100"
          >
            <Checkbox v-model="addToShelfAfterSave" binary input-id="book-add-to-shelf" />
            Po zapisie dodaj na półkę
          </label>
          <Button
            v-else-if="book.id"
            label="Usuń z katalogu"
            icon="pi pi-trash"
            text
            severity="danger"
            class="max-md:px-2"
            @click="deleteConfirm?.ask(book)"
          />
          <span class="hidden flex-1 md:block" />
          <Button label="Anuluj" text severity="secondary" class="hidden md:inline-flex" @click="leaveForm" />
          <Button
            v-if="!isEdit"
            label="Wyczyść"
            outlined
            severity="secondary"
            class="hidden md:inline-flex"
            @click="clearAll"
          />
          <Button
            type="submit"
            :label="isEdit ? 'Zapisz zmiany' : 'Zapisz książkę'"
            icon="pi pi-check"
            :loading="btnShowBusy"
            :disabled="isSaveBtnDisabled"
            class="h-12 flex-1 md:h-auto md:flex-none"
          />
        </div>
      </div>
    </form>
  </MainPageShell>
</template>
