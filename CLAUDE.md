# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

**homeoffice-frontend** is a Vue 3 + TypeScript + Vite application serving as a personal management dashboard with these modules:
- **Finance** — loans, fees, banks, cards, payments, purchases, transactions (vertical slices + TanStack Query)
- **Library** — books, series, authors, bookstores, reading statistics (vertical slices + TanStack Query)
- **Device** — devices catalog, computers, dashboard (vertical slices + TanStack Query)
- **Share** — shared data (firms, company lookup) — still Pinia + `src/views/share`
- **Admin** — users & privileges, logs (vertical slices + TanStack Query in `features/admin`); audit — still Pinia

## Quick Start

```bash
# Install dependencies
npm install

# Development server (watches for changes)
npm run dev

# Type check and build
npm run build

# Format code (Prettier)
npm run format

# Preview production build locally
npm run preview

# Build for Docker
npm run build:docker

# Component catalog (Storybook)
npm run storybook
npm run build-storybook
```

## Development Workflow

### Type Checking & Linting
- **TypeScript strict mode** enabled: `strict: true`, `noUnusedLocals`, `noUnusedParameters`, etc.
- **ESLint** configured with Vue + TypeScript rules (see `eslint.config.ts`)
- **Prettier** for code formatting: 120 char line width, single quotes, 2-space tabs
  - Run `npm run format` before committing
  - **Windows line endings:** `.prettierrc.json` uses `endOfLine: "lf"` — ensure Git is configured with `core.autocrlf=false` or `input`

### Building
- `npm run build` runs **`vue-tsc -b`** (incremental type checking with build info) then Vite bundling
- Vite alias `@` resolves to `src/` (configured in `vite.config.ts`)

## Architecture

### Directory Structure
```
src/
├── features/
│   ├── library/          # Library vertical slices + TanStack Query
│   │   ├── _shared/      # Menu, queryKeys, cloneEntities, storybook/
│   │   ├── home/
│   │   ├── catalog/      # books, categories
│   │   ├── shelf/        # userbooks, statistics
│   │   ├── authors/
│   │   ├── series/
│   │   └── bookstores/
│   ├── finance/          # Finance vertical slices + TanStack Query
│   │   ├── _shared/      # Menu, queryKeys, cloneEntities, storybook/
│   │   ├── home/
│   │   ├── banks/
│   │   ├── cards/
│   │   ├── loans/
│   │   ├── fees/
│   │   ├── payments/
│   │   ├── purchases/
│   │   └── transactions/ # list, dashboard, import/ (strona importu CSV) + UI store
│   ├── device/           # Device vertical slices + TanStack Query
│   │   ├── _shared/      # Menu, queryKeys, cloneEntities, storybook/
│   │   ├── home/         # dashboard + useDeviceDashboard
│   │   ├── devices/      # list/grid/form
│   │   └── computers/    # assemble PCs from devices
│   ├── admin/            # Admin vertical slices + TanStack Query (logs; no per-domain menu/storybook yet)
│   │   ├── _shared/      # queryKeys (adminKeys)
│   │   └── logs/         # LogsView, api/, queries/, types
│   ├── home/             # Strona główna HomeOffice (karty modułów, „Wymaga uwagi”) - see Home below
│   └── account/          # Ustawienia konta vertical slices + TanStack Query (no per-domain menu/storybook yet)
│       ├── _shared/      # queryKeys
│       ├── profile/      # ProfileSection
│       ├── password/     # PasswordSection
│       ├── passkeys/     # PasskeySection - WebAuthn passkey management (see WebAuthn section below)
│       └── activity/     # ActivitySection
├── components/           # Shared UI (buttons, dialogs, layout/ - app shell, menu konta, …)
├── views/                # Błędy 403/503, Share (not Library/Finance/Device/home/auth/admin)
├── stores/               # Shared Pinia only (see below)
├── types/                # Cross-cutting types only (User, Firm, ActiveStatus, FileInfo, …)
├── composables/          # Cross-cutting only (e.g. useEc2Control, useAppNotifications — not module domain)
├── service/              # UtilsService, TranslationService, FileService, …
├── config/               # HTTP client, queryClient, colors, icons, form presets
├── assets/               # CSS, PrimeVue theme, images
├── router/               # Vue Router + auth guard
├── stories/utils/        # libraryStorybook, financeStorybook, deviceStorybook, adminStorybook
└── main.ts               # App entry: Pinia → VueQueryPlugin → Router → PrimeVue
```

### Dual data-layer model

| Layer | Where | Use for |
|-------|--------|---------|
| **TanStack Query** | Library, Finance, Device, Account, Admin logs | Server state: lists, details, mutations, cache, invalidation |
| **Pinia** | Shared + rare UI workflows | Auth, firms, users, files, audit, companyLookup; Finance CSV import UI (`bankCsvImport.store.ts`) |

**Feature pattern (Library / Finance / Device):**
1. Thin HTTP in `features/<domain>/<slice>/api/*.ts` (Axios via `http-common`)
2. Query keys in `features/<domain>/_shared/queryKeys.ts` (`libraryKeys` / `financeKeys` / `deviceKeys`)
3. Hooks in `queries/use*Queries.ts` and `use*Mutations.ts`
4. Domain types in `features/<domain>/<slice>/types.ts` (or `dashboardTypes.ts`)
5. Views call hooks — **do not** put API lists in Pinia
6. After mutations: `invalidateQueries` on related keys (toasts stay in components)
7. Form drafts: clone Query data with `cloneEntities` helpers (readonly → mutable; dates / `Map`)

**Shared Pinia (keep here):**
- `authorization.ts`, `users.ts` (only light `userNames` / `loggedUserName` for modules - admin user management lives in `features/admin/users`), `firms.ts`, `files.ts`, `audit.ts`, `companyLookup.ts`
- Stores get `router` via Pinia plugin in `main.ts`
- **Do not** add new domain server-state stores under `src/stores/` for Library/Finance/Device

**UI-only Pinia exception:** `features/finance/transactions/bankCsvImport.store.ts` (import job status, rows with review / selection / save state) — still invalidates Query after save.

### TanStack Query details
- Singleton: `src/config/queryClient.ts` (`staleTime: 60s`, `gcTime: 5m`, `retry: 1`)
- Registered in `main.ts` with `VueQueryPlugin`; Devtools in `App.vue` when `import.meta.env.DEV`
- `staleTime` marks data stale — it does **not** poll every 60s; refetch happens on remount/focus/invalidate
- Auth: `queryClient.clear()` on **login** and **logout** (not on token refresh) in `stores/authorization.ts`
- Bearer token stays in Axios interceptor — never put tokens in `queryKey`
- Parametrized queries: build key + args with `bindQueryArgs` (`src/config/bindQueryArgs.ts`) and call `queryFn: ({ queryKey }) => fetchX(...argsFor(queryKey))` — **never** `queryFn: () => fetchX(toValue(id))`. A shared key refetched after `invalidateQueries` would otherwise run with another observer's current (changed) params and store the wrong data under the key (seen: shelf dialog zeroing `bookId` → `check?id=0` cached under the book's key)
- Prefetch dictionaries on module entry via `UtilsService`:
  - `getTypesForLibrary()` — bookstores
  - `getTypesForFinance()` — cards, transaction categories/labels (+ firms Pinia if empty)
  - `getTypesForDevice()` — devices list, device types, computers list

### App shell: `TheHeader`, menu konta, pasek na telefonie
- `TheHeader.vue`: logo → strona główna; od `lg` linki modułów z `components/layout/appModules.ts` (`APP_MODULES`: Finanse / Biblioteka / Urządzenia → strona główna modułu, filtrowane uprawnieniami, aktywny moduł po ścieżce - `matches(path)`); dzwonek, motyw, plakietka (imię od `xl`) otwierająca `Popover` z `AccountMenuContent`
- `components/layout/AccountMenuContent.vue` - jedna treść menu konta (przeglądarka: `Popover`; telefon: `AccountSheet` - Drawer od dołu, prop `sheet`): Ustawienia konta, Administracja (Użytkownicy i uprawnienia, Logi - tylko `hasAccessAdmin`), Serwer (`ServerStatusRow` + `useInstanceStatus` - stan EC2 pobierany przy otwarciu menu, bez odpytywania w tle; Smartgaz tylko admin; całość tylko przy `EC2_CONTROL_ENABLED`), motyw (tylko arkusz), Wyloguj. Nie ma już `TheMenu` ani `InstanceControl`
- Telefon: trasy z `meta.mobileAppBar` (strona główna, konto, uprawnienia, logi, 403) → `App.vue` ukrywa `TheHeader` i renderuje `AppMobileTopBar` (bez dolnej nawigacji): logo, a z `meta.mobileTitle` - „←” (`router.back()`, bez historii → strona główna) i tytuł; awatar otwiera `AccountSheet`. Widoki chowają własne `h1` poniżej `md` (tytuł jest w pasku)
- Administracja od `md`: `features/admin/_shared/AdminSectionBar.vue` w slocie `#top` (Użytkownicy - też dla `UserDetail`, Logi)

### Global Notifications (bell in `TheHeader`)
- Cross-cutting "things needing attention" (e.g. Finance email proposals), shown everywhere via `NotificationsBell.vue` in `TheHeader.vue` — not gated to a single module's menu/dashboard
- Contract: `AppNotification` in `src/types/Notification.ts` — `{ id, module, icon, label, count, route, severity?, toastMessages? }`
- Per-module adapter: `features/<domain>/_shared/notifications.ts` exporting `use<Domain>Notifications()` (see `features/finance/_shared/notifications.ts`) — reuses that domain's existing Query hooks (same `queryKey` → no extra requests), and gates them with `enabled: authStore.isAuthenticatedOrToken` since the bell/watcher are mounted even on the login screen
  - Must always return an entry, even at `count: 0` — don't filter empty sources out. `NotificationsBell` filters `count > 0` for display, but `useNotificationsWatcher` needs `toastMessages` available at every count (including the transition down to 0) to diff correctly
- Aggregator: `src/composables/useAppNotifications.ts` — combines every module's list; add `useLibraryNotifications()` etc. here as new domains gain notifications
- Sticky-toast watcher: `src/composables/useNotificationsWatcher.ts` — diffs `count` per source, shows a manually-dismissed Toast (no `life`) on increase/decrease. **Singleton** — called exactly once, in `App.vue`. Never call it again elsewhere (duplicate calls duplicate Toasts)
- `NotificationsBell.vue` (`src/components/`) — the dropdown UI; safe to read `useAppNotifications()` from multiple places (Query dedupes), unlike the watcher

### Feature modules (slices)

**Library** — `features/library/`
```
catalog/     BooksView (+ BookCatalogRow, BooksFilterBar, BooksFilterSheet, useBooksCatalog), BookView, BookFormFields, BookStatusGrid, …
shelf/       ShelfView (+ ShelfToReadTab, ShelfReadTab), Statistics, AddEditUserBookDialog, ReadNowCard, ReadNowActions
authors/     AuthorsView (+ AuthorList, AuthorDetail)
series/      SeriesView (+ SeriesList, SeriesDetail, SeriesVolumes, seriesVolumes.ts), SeriesAssistant, AddEditSeriesDialog
bookstores/  BookstoresView (+ BookstoreDialog), BookstoreDetailView
home/        LibraryHomeView
_shared/     TheMenuLibrary, queryKeys, cloneEntities, storybook/
```
- Wyszukiwanie zdaniem (tekst lub dyktowanie) w `BookView` (to samo pole przyjmuje adres strony książki - prop `urlImport`, zdarzenie `importLink(url, ai)`): `catalog/BookTextSearchPanel.vue` (pole, mikrofon, „Zrozumiałem…”, kandydaci), `SeriesAnswerView.vue` + `SeriesVolumeItem.vue` (odpowiedź o cyklu: następny tom jako duża karta `variant="hero"`, listy jako wiersze; etykiety jak na stronie cyklu - `answerVolumeState()` + `VOLUME_STATE_*` z `series/seriesVolumes.ts`; tom z katalogu → karta książki przez zdarzenie panelu `showBook`), `api/bookSearchApi.ts`, `bookSearchMessages.ts` (komunikaty `series.status`, etykiety intencji, szablony zdań), `useSearchBookByTextMutation`; mowa w `src/composables/useSpeechRecognition.ts` (Web Speech API, `pl-PL`)
- Kontrakt: `POST /v1/library/book/search/text` z `{ text }` (max 500 znaków) zwraca intencję, zrozumiane `query` oraz kandydatów książek albo odpowiedź o cyklu; pytania o cykle zawsze dają `200` (powód w `series.status`), `503` = model AI niedostępny - szczegóły: `homeoffice-backend/docs/BOOK_SEARCH.md`
- Wyszukiwanie po zdjęciu okładki: `POST /v1/library/book/search/image` (multipart, pole `image`), odpowiedź tego samego typu co `/search/text` (zawsze `FIND_BOOK`, bez podpowiedzi półki). Przycisk aparatu w `BookTextSearchPanel` włącza prop `image` (stan z `useBookTextSearch().image`, zdarzenie `search-image` → `searchImage(file)`; to samo zdarzenie daje wklejenie obrazu Ctrl+V i przeciągnięcie pliku na panel - `@paste` / `@drop` na kontenerze pola, wspólne `submitImage`; obrazek przeciągnięty ze strony bywa tylko adresem - nie pobieramy go (CORS), tylko podpowiadamy „Kopiuj grafikę” + Ctrl+V); podłączone w `BookView`, `LibraryAskDialog`, `BooksNotFoundSearch` (nie w oknie cyklu). Przed wysłaniem `catalog/coverImage.ts` (`prepareCoverImage`): `createImageBitmap` z orientacją EXIF, dłuższy bok ≤ 1568 px, JPEG 0.8, limit 5 MB - przy okazji HEIC → JPEG. **Gotcha:** `http-common` ma domyślne `Content-type: application/json`, przy którym axios zamienia `FormData` na JSON - `searchBookByImage` nadpisuje nagłówek na `multipart/form-data` (axios w przeglądarce i tak go usuwa, a przeglądarka dokłada `boundary`)
- Wyniki `FIND_BOOK` w `BookTextSearchPanel`: „Zrozumiałem” jako jedna linia etykiet + liczba wyników, kandydaci w dwóch kolumnach (od md), etykieta „W bibliotece” z `BookSearchResult.bookId` (backend dopasowuje wyniki do katalogu po tytule i nazwisku autora) - wtedy przycisk to „Otwórz kartę książki” (zdarzenie `showBook` → `openBookDetails`) zamiast importu; w oknach (`compact`) pasek „Wybrano: …” z przyciskiem przyklejony do dołu. Najwyżej 3 przykłady; notka o rozpoznawaniu mowy przez Google tylko podczas dyktowania (i w podpowiedzi mikrofonu). `LibraryAskDialog`: „Ostatnie pytania” (prop `recent`, zdarzenie `clearRecent`) z `home/useRecentAsks.ts` - 5 pozycji w `localStorage.libraryAskRecent`, pokazywane przy pustym polu przed wyszukaniem
- Zdanie z samym autorem („znajdź książki autora X”, bez tytułu) daje listę jego książek (do 20, bez `bestMatch`) - backend `searchBooksByAuthor`; pusty wynik → komunikat o autorze w `BookTextSearchPanel`
- To **mutation**, nie query (każde wywołanie kosztuje model AI); wybór kandydata/tomu idzie istniejącą ścieżką `importBookFromUrl` w `BookView`; `number` tomu to tekst - nie parsuj i nie sortuj
- Osadzanie poza `BookView`: stan i wysyłka w `catalog/useBookTextSearch.ts` (toasty 503/błąd, blokada równoległych wywołań); panel ma propsy `examples` / `placeholder` / `compact` / `confirmLabel` (przykłady z kontekstu, np. `buildSeriesExamples(title)`). Import spoza formularza = `router.push(bookImportLocation(url, hints))` (`catalog/bookImportRoute.ts`) - `BookView` odczytuje `?importUrl=…`, czyści query, czeka na słowniki i uruchamia `importBookFromUrl`. Wejście spoza formularza przekazuje `returnTo` (`bookImportLocation(…, route.fullPath)` / `bookEditLocation(id, route.fullPath)`, walidacja w `readReturnTo` - tylko ścieżki `/…`): `BookView` pokazuje wtedy „Wróć”, a po zapisie (edycja) lub kroku półki (import) wraca na tę stronę zamiast listy książek. Okno asystenta dla jednego cyklu „Zapytaj o cykl”: `series/SeriesAssistantDialog.vue` (`askAbout(intent)` przez ref; telefon: pełny ekran z ←) - zakładki Następny tom / Nieprzeczytane / Wszystkie tomy z odpowiedziami zapamiętanymi do zmiany cyklu (powrót do zakładki nie woła AI, „Zapytaj ponownie” - tak), własne pytanie w polu na dole (panel z `part="input"`, odpowiedź w zakładce „Twoje pytanie” przez panel z `part="results"`), pasek postępu bez AI z `series/useSeriesVolumeItems.ts` (wspólne z `SeriesVolumes`); `hasSupportedSeriesSource()` z `series/seriesSource.ts` - bez adresu lubimyczytac.pl szybkie pytania są wyłączone. Użycia: `series/SeriesAssistant.vue` na stronie cyklu (jeden rząd „✦ Zapytaj o cykl” + trzy pytania) oraz półka „Czytam” (`ReadNowCard` - „Co dalej?” i propozycja następnego tomu po zmianie statusu READ_NOW → READ - tylko potwierdzenie, bez automatycznego wywołania AI; logika w `ReadNowActions`) oraz pole „Zapytaj bibliotekę” w menu (od md, `_shared/LibraryAskMenuField.vue` na każdej stronie Library: Enter → `askDialog.openWithText`, mikrofon / aparat jako skróty, klawisz `/` ustawia kursor; przykłady z `buildHomeExamples()`: czytane cykle + cykl z nowościami) oraz katalog (`catalog/BooksNotFoundSearch.vue` w pustej liście `BooksView`, gdy szukano tekstem / autorem / tytułem albo jednym cyklem - pole wstępnie wypełnione zdaniem z `buildCatalogExamples()`, bez automatycznej wysyłki) oraz menu (`TheMenuLibrary` - pole i skróty otwierają `home/LibraryAskDialog.vue`; półka i cykle do przykładów pobierane dopiero po otwarciu okna przez parametr `enabled`; wspólne przykłady w `home/useLibraryAskExamples.ts`). Akcje z wyników poza formularzem: `catalog/useBookSearchNavigation.ts` (import z `returnTo` = bieżąca strona); książka już w katalogu (kandydat z `bookId`, tom cyklu) zawsze otwiera kartę książki (`showBook` → `openBookDetails`), nie formularz edycji
- **Telefon (< `md`)**: trasy Library mają `meta: { mobileModuleBar: true }` → `App.vue` ukrywa `TheHeader` i robi w `main` miejsce na dolny pasek. `TheMenuLibrary` renderuje wtedy `LibraryMobileTopBar` (logo, „Zapytaj AI”, dzwonek, awatar, pasek ładowania), `LibraryBottomNav` (Tablica / Książki / Półka / Cykle / Więcej, `fixed`) i `LibraryMoreSheet` (Drawer od dołu: autorzy, księgarnie, statystyki, szukaj cyklu, motyw, HomeOffice, wyloguj); Od `md` zamiast PrimeVue Menubar własny pasek sekcji (same linki z `_shared/useLibrarySection.ts` - wspólne z dolną nawigacją; aktywna podkreślona), pole „Zapytaj bibliotekę” od `xl` (niżej ikona ✦), „Nowa książka” i pasek ładowania. Wylogowanie: menu konta pod plakietką w `TheHeader` (wspólne dla modułów). Wspólne: `useTheme` (stan motywu, też w `ThemeSwitcher`), `useUserBadge` (imię, inicjały, awatar, też w `TheHeader`)
- „Zapytaj bibliotekę” na telefonie: na tablicy zamiast panelu pasek z trzema wejściami (tekst → `askDialog.open('focus')`, mikrofon → `open('voice')`, aparat → `openWithImage(file)`); `LibraryAskDialog` to na telefonie pełny ekran ze strzałką ←, a otwarcie dopisuje `?ask=1`, żeby systemowe „wstecz” zamykało okno (przejście do formularza najpierw zdejmuje `ask` przez `replace`). Pole w `BookTextSearchPanel` ma ikony w środku (puste: mikrofon + aparat, z tekstem: wyczyść + wyślij), prop `autostart`; input pliku bez `capture` (Android daje wybór aparat / galeria)
- **Karta książki** (tylko do odczytu): `catalog/BookDetailsPanel.vue` - Drawer z prawej (telefon: pełny ekran ze strzałką ←), zamontowany raz w `TheMenuLibrary`; otwierany parametrem `?book=<id>` przez `catalog/useBookDetails.ts` (`openBookDetails(id)` z dowolnego widoku; zamknięcie = `back()`, gdy poprzedni wpis historii to ta sama strona bez parametru, inaczej `replace`; `closeForNavigation()` przed przejściem do formularza). Zawartość: katalog (okładka, autorzy, kategorie, cykl, opis), pozycje z `GET /userbook/check?id=` (edycja / „Dodaj wydanie” przez `ReadNowActions`), tomy cyklu (`useBooksInSeriesQuery`), dostępność audiobooka tylko na żądanie
- **Tablica (wariant C)**: telefon - rząd `ReadNowCard`; od md `home/ReadNowFeatured.vue` (jedna książka na pierwszym planie + miniatury), obok nowości w cyklach i `home/YearSummaryCard.vue` (`useBookStatisticsQuery`, bieżący rok), pod spodem `shelf/RecentlyReadStrip.vue` (READ z bieżącego roku - ten sam klucz co „Przeczytane”; poprzedni rok tylko gdy < 8). Okładki i tytuły otwierają kartę książki
- **Okno półki** (`shelf/AddEditUserBookDialog.vue` + `UserBookFormFields.vue`): jedna kolumna 640 px (telefon: pełny ekran ze strzałką ←), nagłówek z okładką / tytułem / autorem / cyklem; kolejność: stan czytania (pigułki `LibraryOptionPills`) + daty, wydanie i własność, księgarnia, notatki. Lista księgarń ma wyszukiwanie i w stopce „＋ Dodaj księgarnię „tekst”” → `BookstoreDialog` (prop `defaultName`), nowa księgarnia od razu wybrana. Automatyczne daty: „Czytam” bez początku → dziś, „Przeczytana” bez końca → dziś (podpowiedź „ustawiono dziś”). Dostępność audiobooka sprawdzana tylko przy wydaniu Audiobook. Stopka: PrimeVue `Button` (Zapisz = primary), „Usuń z półki” przez prop `deletable` + zdarzenie `delete` (potwierdzenie robi rodzic, np. `ReadNowActions`)
- **Moja półka**: `shelf/ShelfView.vue` - jedna strona z zakładkami Czytam / Poczekalnia / Przeczytane; zakładki to linki do dotychczasowych tras (`UserBooksReadNow` / `UserBooksToRead` / `UserBooksRead`, router przekazuje prop `tab`). Wyszukiwanie (min. 3 znaki, `GET /userbook/search`) obejmuje całą półkę. Czytam = siatka `ReadNowCard` (`fluid`); Poczekalnia (`ShelfToReadTab` + `ShelfWaitingCard`) - filtry własności / wydania, sortowanie (cykl i tom / tytuł / autor), „Zacznij czytać” (`ReadNowActions.startReading`); Przeczytane (`ShelfReadTab`) - rok jako pigułki (lata ze statystyk, ostatnie 4 + „Starsze…”), podsumowanie wg wydania, okładki pogrupowane po miesiącu; okładki otwierają kartę książki
- **Spis książek** (`catalog/BooksView.vue`, bez DataTable): stan filtrów w `catalog/useBooksCatalog.ts` (poziom modułu - przetrwa przejście do formularza; wyszukiwanie ≥ 3 znaki i autor z debounce, kategorie, cykle, sortowanie z `BOOKS_SORT_OPTIONS`, strona). Filtrowanie / sortowanie / strony robi backend (`GET /book/page`). Komputer: `BooksFilterBar` (pole + okienka `Popover` z `Listbox` + `Select` sortowania), lista `BookCatalogRow` (kolumny `BOOK_ROW_GRID`), `Paginator`. Telefon: pole + `BooksFilterSheet` (Drawer od dołu, zmiany działają od razu), `BookCatalogRow compact`, „Pokaż więcej” przez `useBooksInfiniteQuery` (klucz `books.infinite`). Przełączanie zapytań przez `useMediaQuery('(min-width: 768px)')` (`src/composables/useMediaQuery.ts`). Status na półce: `Book.shelfStatus` (tylko z `/book/page`; READ_NOW > NOT_READ > READ, `null` = nie ma na półce) - „＋ Na półkę” przez `ReadNowActions.addToShelf`, status otwiera kartę książki. Usunięcie z katalogu: `catalog/DeleteBookConfirm.vue` (`ask(book)` przez ref) - w „⋮” wiersza (komputer) i w „⋮” nagłówka karty książki
- **Formularz książki** (`catalog/BookView.vue` + `BookFormFields.vue`): u góry jedno pole `BookTextSearchPanel` z `url-import` (adres → import, zdanie → wyszukiwanie, „Odczytaj przez AI” pod polem dla adresu); po imporcie zwija się do paska „Uzupełniono z <host>” (`importedFrom`, „Szukaj innej”). Upuszczenie zdjęcia okładki / linku i wklejenie obrazu (Ctrl+V) działa na całej stronie nowej książki - `catalog/usePageImageDrop.ts` (nakładka „Upuść…”; w edycji wyłączone). Pola: okładka z adresem po lewej (backend sam kopiuje okładkę z adresu do S3 przy zapisie), tytuł / autorzy / cykl i tom / kategorie / opis; nowa wartość przez „＋ Dodaj … „tekst”” w stopce listy podpowiedzi `AutoComplete` (`addAuthor/addSeries/addCategory(text)` → `AuthorDialog` / `AddEditSeriesDialog` / `catalog/CategoryDialog.vue` z wpisanym tekstem, nowa pozycja od razu wybrana). `CategoryDialog`: duplikat na żywo (klucz jak w backendzie - bez wielkości liter, polskich znaków, spacji) z „Użyj tej kategorii” i zablokowanym zapisem, „Podobne kategorie” (wspólny początek słowa ≥ 5 znaków albo jedno słowo zaczyna drugie, najwyżej 4) do wybrania kliknięciem; backend też odrzuca duplikat. Przyklejony pasek zapisu: „Po zapisie dodaj na półkę” (`localStorage.bookFormAddToShelf`, zastępuje okno z pytaniem), Anuluj / Wyczyść / Zapisz; w edycji „Usuń z katalogu” (`DeleteBookConfirm`). Telefon: trasa ma `meta.mobileFormPage` - bez paska modułu i dolnej nawigacji (`TheMenuLibrary`, `App.vue`), własny nagłówek „←”
- **Cykle** (`series/SeriesView.vue`): trasy `Series` (`/library/series`, lista) i `SeriesDetail` (`/library/series/:id`, prop `id`, meta `mobileFormPage`). Komputer: `SeriesList` po lewej + `SeriesDetail` po prawej; telefon: lista albo osobna strona cyklu z „←”. Lista: wyszukiwanie, filtry Wszystkie / Z nowościami (`hasNewBooks`) / W trakcie (`isSeriesInProgress`), postęp z `bookCount` / `readCount` / `readNowCount` (tylko `GET /series`). Szczegóły: źródła (`seriesLinks` - `url` rozdzielone `;;`), „Sprawdź nowe tomy” (`useCheckSeriesNewVolumesMutation` → `POST /series/{id}/new-volumes/check[?url=]`; kilka źródeł → menu „Wszystkie źródła” / jedno źródło), „⋮” edycja / usunięcie, `SeriesAssistant`, `SeriesVolumes` - pasek postępu (segment na tom) i siatka okładek (telefon: lista) ze stanem z `Book.shelfStatus` (backend wypełnia go też w `GET /book/series/{id}`); nowe tomy ze źródła są zapamiętane w backendzie (`useSeriesNewVolumesQuery` → `GET /series/{id}/new-volumes`, typ `SeriesNewVolume`): „Do katalogu” = formularz książki z importem z adresu tomu (`bookImportLocation` + powrót), „Ukryj” (`useDismissSeriesNewVolumeMutation`) = nie liczy się do „nowe”; „Na półkę” → `ReadNowActions.addToShelf`. Znacznik „nowe” cyklu (`hasNewBooks`) = są nieukryte nowe tomy - gaśnie, gdy trafią do katalogu (dlatego zapis książki unieważnia też `libraryKeys.series`), czytanie go nie zmienia; szczegóły w `homeoffice-backend/CLAUDE.md`. „Tomy cyklu” (`SeriesCarouselInfoDialog`) pokazuje `SeriesVolumes` w oknie + link do strony cyklu - tylko od md (karta książki, `ReadNowFeatured`); na telefonie „Tomy cyklu” w karcie książki przechodzi na stronę cyklu (`closeForNavigation` + `SeriesDetail`). Dawne „Szukaj cyklu” (`/library/book/series`) przekierowuje na Cykle
- **Okno cyklu** (`series/AddEditSeriesDialog.vue`, jedno w całej aplikacji: strona Cykli i „＋ Dodaj cykl” w formularzu książki): `v-model:visible`, propsy `idSeries` / `isEdit`, `defaultTitle` / `defaultUrl` (nowy cykl), `offerCheck` („Po zapisie sprawdź tomy w źródłach” → `save(series, checkAfterSave)`), `deletable` (zdarzenie `delete`). Źródła to lista adresów (`SeriesSourceField` - etykieta serwisu z `describeSeriesSource`: obsługiwany / inny serwis / ostrzeżenie przy adresie książki), zapis przez `joinSeriesUrls` (`;;`, bez pustych i powtórzeń); adres jest opcjonalny. **Gotcha:** `v-for` z komponentami PrimeVue bezpośrednio w tym oknie gubił zmienne pętli w `vue-tsc` (szablon kompilował się poprawnie) - stąd wiersz wydzielony do `SeriesSourceField`
- **Autorzy** (`authors/AuthorsView.vue`, układ jak Cykle): trasy `Authors` (`/library/authors`) i `AuthorDetail` (`/library/authors/:id`, meta `mobileFormPage`). `AuthorList` - cała lista z `GET /author` (204 = pusto) z `bookCount` / `readCount` / `readNowCount`, filtrowana w przeglądarce (Wszyscy / Czytani / Bez książek), sortowanie A–Z (nagłówki z literą) albo wg liczby książek. `AuthorDetail` - książki z `GET /book/author/{id}` (z `shelfStatus`) pogrupowane wg cykli (link do strony cyklu) + „Pojedyncze książki”, siatka `catalog/BookStatusGrid.vue`; „Co jeszcze napisał?” = `LibraryAskDialog.openWithDraft(zdanie)` (zdanie w polu, bez automatycznej wysyłki). Dodawanie / edycja autora: `authors/AuthorDialog.vue` (też „＋ Dodaj autora” w formularzu książki) - Imię (opcjonalne) → Nazwisko (wymagane), ⇄ zamiana pól, wykrywanie duplikatu na żywo (klucz jak w backendzie: bez wielkości liter, polskich znaków, spacji) z „Użyj tego autora” i zablokowanym zapisem; backend też odrzuca duplikat (dodanie i zmiana nazwy) oraz usunięcie autora z książkami. Usuwanie tylko w „⋮” na stronie autora
- **Księgarnie** (`bookstores/BookstoresView.vue`): karty (telefon: lista) posortowane wg `readCount`, pasek udziału w przeczytanych i „na półce N” (`shelfCount`) - oba pola z `GET /bookstore` (po `id`; stare `GET /userbook/statistics/bookstore`, dopasowywane po nazwie, nie jest już używane we frontendzie). Dodawanie / edycja / usunięcie w `BookstoreDialog` (nazwa wymagana, adres opcjonalny). Karta (rozciągnięty link) prowadzi do `BookstoreDetailView` (`/library/bookstores/:id`, meta `mobileFormPage`): moje pozycje z księgarni (`useUserbooksByBookstoreQuery` → `GET /userbook/bookstore/{id}`), filtr Na półce / Przeczytane (grupy wg roku zakończenia) / Wszystkie, okładki otwierają kartę książki. Zmiany na półce unieważniają też `libraryKeys.bookstores` i `libraryKeys.authors` (liczby liczone z półki)
- **Statystyki** (`shelf/StatisticsView.vue`): wybrany rok (domyślnie bieżący; pigułki ostatnich 4 lat + „Starsze…”) albo „Wszystkie lata”. Kafelki (przeczytane + zmiana r/r, średnio w miesiącu / roku, wg wydania, rekord), miesiące (słupek → `UserBooksRead?year=` - `ShelfReadTab` czyta `?year`), księgarnie i najczęściej czytani autorzy - w roku liczone w przeglądarce z `useUserbooksByStatusAndYearQuery(READ, rok)`, dla wszystkich lat z `readCount` w `GET /bookstore` i `GET /author`. Lata wg wydania (`GET /userbook/statistics`) jako słupki skumulowane + „Pokaż tabelę”. Wykresy: PrimeVue `Chart` (Chart.js); kolory wydań z palety kategorycznej sprawdzonej walidatorem (osobne kroki dla jasnego i ciemnego motywu przez `useTheme().isDark`), w jasnym motywie pomarańcz / morski < 3:1 - dlatego zawsze legenda i liczby
- Cykl o id 2 to w bazie pusty wpis „bez cyklu” - sprawdzaj `isRealSeries()` z `series/seriesSource.ts` przed pokazaniem cyklu / numeru tomu
- Akcje „Czytam teraz” (edycja, usunięcie, „Przeczytana”, „Co dalej w cyklu?” + propozycja następnego tomu, `askAboutSeries`, `addToShelf`) w `shelf/ReadNowActions.vue` (okna + metody przez ref); karta z szybkimi akcjami na telefonie: `shelf/ReadNowCard.vue` (Tablica)
- Podpowiedzi `editionType` / `ownershipStatus` z `query` trafiają do `AddEditUserBookDialog` (`default-edition-type`, `default-ownership-status`) jako wartości domyślne nowej pozycji na półce

**Finance** — `features/finance/`
```
banks/ cards/ loans/ fees/ payments/ purchases/ transactions/ home/
_shared/     TheMenuFinance, queryKeys, cloneEntities, storybook/
```
- **Import CSV** (Millennium) - strona `transactions/import/CsvImportView` (trasa `TransactionsImport`, `/finance/transactions/import`, meta `mobileFormPage`), nie okno. `BankCsvImportControl` to tylko przycisk (Transakcje - na telefonie ikona obok miesiąca, Zakupy · Do spłaty): bez importu wybór pliku → `startImport` → strona; w trakcie / czekający → strona („· czeka”). Stan w `bankCsvImport.store.ts` (HTTP: `api/csvImportApi.ts`): wiersz ma `review` / `selected` / `savedNow` / `saveError` (`ImportRowState`); `prepareReview(otherFirmId, cardIds)` raz po wczytaniu (strona woła, gdy są firmy i karty) - do „Do sprawdzenia” idą transakcje bez kategorii / firmy albo z firmą „Inne”, zakupy bez karty / z „Inne” (`import/importRows.ts`), reszta od razu zaznaczona. Zakładki Transakcje bankowe / Zakupy kartą (`ImportTransactionsTab` / `ImportPurchasesTab`), każda z 3 kafelkami `ImportTile` = przełączniki widoczności grup (domyślnie widoczne; wyłączony - przerywana ramka, `pi-eye-slash`, w liście `ImportHiddenGroup` „… ukryte · Pokaż”): Do sprawdzenia (karta `ImportReviewCard` jeden wiersz naraz - „Dalej” wymaga kategorii i firmy / karty, „Pomiń” = odznaczony w Gotowe) / Gotowe do zapisu (`ImportRowList`, wiersz rozwija `ImportTransactionFields` / `ImportPurchaseFields` w miejscu, na telefonie w `Drawer`; zakupy: „Karta dla zaznaczonych”) / Zapisane i w bazie. Zapis osobno dla zakładki (pasek w `#bottom`), wiersz po wierszu: udane `exists` + `savedNow`, nieudane z `saveError` wracają do „Do sprawdzenia” (Niezapisane, „Ponów” = zapis jednego wiersza) - bez duplikatów. Pigułki kategorii i ostatnie etykiety wspólne z oknem transakcji: `transactions/useCategorySuggestions.ts`
- **Transakcje** (`transactions/`): zakładki „Lista” (`TransactionsView`, trasa `Transactions`) / „Analiza” (`TransactionsDashboardView`, `TransactionsDashboard`) w `TransactionsHeader`. Filtry wspólne: `useBankTransactionFilters` (pusta lista kategorii / etykiet / osób = bez filtra; rodzaj Wszystkie / Wydatki / Przychody; wyszukiwanie w notatce i nazwie firmy; kwota od–do; osoby - domyślnie zalogowany, inne tylko administrator) + `TransactionFilterBar` (komputer: pasek z okienkami `Popover`; telefon: arkusz). Lista: miesiąc, kafelki (przychody, wydatki, bilans, zakupy kartami), dni z sumą (`groupTransactionsByDay`), wiersz `TransactionRow` (`compact` na telefonie, dotknięcie = edycja), „⋮” i usuwanie w `TransactionActions` (`openMenu` / `remove` przez ref), na telefonie pływające „+”. Analiza (`useBankTransactionsDashboard`, wszystko liczone w przeglądarce z `/between`): okres Miesiąc / 3 miesiące (do wybranego miesiąca) / Rok / Własny, kafelki (średnia / mies., bilans i % oszczędności = bilans ÷ przychody, największa kategoria), jeden wykres `dashboard/TransactionFlowChart` (przychody i wydatki; bilans przedziału i narastająco w podpowiedzi), kategorie Wydatki / Przychody, szczegóły klikniętej kategorii pod wykresami (w czasie, najczęstsze firmy, transakcje). Okno `AddEditTransactionDialog`: najpierw rodzaj Wydatek / Przychód (zawęża kategorie), kwota, data z „Dziś / Wczoraj”, firma przez `NamedEntityAutoComplete`, kategoria jako pigułki - najczęstsze dla firmy liczone z transakcji w cache (`getQueriesData(financeKeys.transactions.all())`) + „Więcej…” z „Nowa kategoria”, etykiety (ostatnio używane na początku, `localStorage.recentTransactionLabels`), „Dodaj kolejną” (`localStorage.transactionFormAddAnother`). Dawne API salda (`fetchCurrentBalance` / `fetchBalanceSeries`) było zaślepką - usunięte
- **Okna (wzór okna transakcji)**: `config/dialogPt.ts` - `dialogPt` (stopka z linią), `dialogClass` + `max-w-*`, `dialogLabelClass` (etykiety nad polami bez „:”), `dialogErrorClass` / `dialogHintClass`, `useDialogPosition()` (telefon: od dołu); stopka = PrimeVue `Button` „Anuluj” (`text`, `secondary`) + główny z nazwą czynności - nie `OfficeButton`. Wspólne `ConfirmationDialog` (cała aplikacja): ikona, `title` (pytanie, opcjonalne), `msg` (HTML - dane przez `escapeHtml`), `label`; `severity` domyślnie `danger`, gdy etykieta zaczyna się od „Usuń”. `AddFirmDialog` / `AddBankDialog` = `components/share/QuickPartyDialog.vue` (`kind`: nazwa, NIP z GUS, adres i kontakt zwinięte). `PayPaymentDialog` sam jest oknem (`v-model:visible`; kwota + data z „Dziś / Wczoraj / W terminie” - prop `deadline`; „Skąd zapłacono” jako kafelki).
- Firms stay in Share (`useFirmsStore`) — Finance consumes them
- **Nawigacja (jak Library)**: sekcje w `_shared/useFinanceSection.ts` (`FINANCE_SECTION_LINKS` z uprawnieniem `can`, `useFinanceSectionLinks`, `useFinanceSection` - aktywna sekcja po pierwszym segmencie `/finance/<sekcja>`; Tablica to `/finance`). Od md `TheMenuFinance` = pasek sekcji + koperta propozycji z e-maila + „Dodaj” (`Menu` z `_shared/financeNewItems.ts`) + pasek ładowania (`useIsFetching(financeKeys.all)`); telefon: `FinanceMobileTopBar`, `FinanceBottomNav` (Tablica / Płatności / Zakupy / Transakcje / Więcej), `FinanceMoreSheet` (Dodaj, Kredyty, Opłaty, Karty, Banki, Firmy, propozycje, motyw, wyloguj). Wszystkie trasy Finansów (i Firm) mają `meta.mobileModuleBar`; `mobileFormPage` dopiero przy przebudowie formularzy. Karty / banki / firmy = `hasAccessFinance` (ROLE_FINANCE)
- **Zakupy** (`purchases/`): zakładki „Do spłaty” (`PurchasesCurrentView`, trasa `PurchasesCurrent`) / „Wszystkie” (`PurchasesView`, `Purchases`) w `PurchasesHeader` (linki jak zakładki półki). Do spłaty: pasek filtra karty (komputer: „Wszystkie karty” + 4 karty + „Więcej kart” z wyszukiwaniem, wybrana karta z listy wskakuje na pasek; telefon: wszystkie w przewijanym rzędzie; karty po terminie pierwsze, potem wg terminu; domyślnie wszystkie, wyboru **nie** zapamiętujemy; liczone w przeglądarce z `/purchase/current`, kafelki i grupy podążają za filtrem; pasek tylko przy ≥ 2 kartach, wtedy kafelek „Do spłaty razem” przejmuje „Wszystkie karty”), kafelki, grupy spłat termin + karta (po terminie na górze, w grupie wg daty zakupu) z „Spłać kartę”, osoba z FINANCE_PURCHASE_WRITE_ALL (`?userId=` ustawia osobę). Wszystkie: `usePurchasesInfiniteQuery` (klucz `purchases.infinite`, po 50, `purchaseDate` DESC), filtry wyszukiwanie (≥ 3 znaki, debounce) / status (`localStorage.selectedFilterPurchases`) / karta / firma / data zakupu (dokładnie / przed / po) / osoba (z READ_ALL także „Wszyscy”), na telefonie w arkuszu; lista pogrupowana po miesiącu zakupu. Wspólne: `PurchaseActions` (`markPaid(list)`, `toggleStatus`, `remove` z potwierdzeniem), `PurchaseRowMenu` (edytuj / status / usuń; zakup z raty zapłaconej kartą nie do usunięcia; CONVERTED → „Otwórz kredyt”), `PurchaseSelectionBar` (zaznaczone otwarte zakupy → spłacone / zamień na kredyt `LoanFromPurchases`), `usePurchaseLookup.ts` (nazwy firm i kart, `isPurchaseOpen`, `escapeHtml` do okien z `v-html`). `useFinancePerson(…, { storageKey })` pamięta osobę w `sessionStorage`. Formularz zakupu (`PurchaseView`, trasy `Purchase` i `PurchaseProposalReview`, meta `mobileFormPage` - na telefonie własny nagłówek „←”): kwota + data („Dziś” / „Wczoraj”), firma (`AutoComplete` z „＋ Dodaj firmę „…”” → `AddFirmDialog` z `defaultName`, nowa firma od razu wybrana), co kupiono (podpowiedzi z 30 ostatnich zakupów w tej firmie - `usePurchasesPageQuery` z `enabled`), osoba (pigułki, WRITE_ALL; zmiana czyści kartę), karta jako kafelki (aktywne karty osoby, w edycji wszystkie), termin spłaty z backendu (`fetchPurchasePaymentDeadline` przy zmianie karty / daty), dodatkowe informacje zwinięte; pasek zapisu w slocie `#bottom` `MainPageShell`: „Po zapisie dodaj kolejny” (`localStorage.purchaseFormAddAnother` - zostają osoba, karta, data), „Usuń zakup” w edycji (`PurchaseActions.remove`, blokada dla zakupu z raty), w propozycji „Odrzuć propozycję” i ramka źródła z dopiskami „· z e-maila”. Dane z cache wypełniają formularz (`watch` z `immediate`)
- **Kredyty / Opłaty - listy** (`LoansView` / `FeesView` = `payments/ObligationsList.vue` z `kind`): karty zamiast DataTable (model `paymentSchedule.ts` - postęp, pozostało, następna / zaległa rata; klik → harmonogram `PaymentLoan` / `PaymentFee`). Dane: `useLoansPageQuery` / `useFeesPageQuery` (z `enabled`) jedną stroną 500 pozycji, status w backendzie (`localStorage.selectedFilterLoans|Fees`, domyślnie „W trakcie”), wyszukiwanie / bank-firma / sortowanie w przeglądarce. Osoba z *_READ_ALL (+ „Wszyscy”). Zaznaczanie kart → pasek „pozostało” + „następne raty” (dawne „Wybrane”), pod listą „Przefiltrowane (pozostało)”. „⋮”: harmonogram, edytuj, kopiuj (opłata - `?copyFromId=`), status (`PaymentStatusConfirm`), usuń. W opłacie `amount` = kwota JEDNEJ wpłaty
- **Formularze kredytu i opłaty** (`loans/LoanView`, `fees/FeeView`, meta `mobileFormPage`; pasek zapisu w `#bottom` `MainPageShell`; dane z cache przez `watch` z `immediate`): bank / firma przez `_shared/NamedEntityAutoComplete.vue` (podpowiedzi + „＋ Dodaj bank / firmę „…”” → `AddBankDialog` / `AddFirmDialog` z `defaultName`, nowa pozycja od razu wybrana), osoba jako pigułki (*_READ_ALL). Kredyt: tryby nowy / edycja / zamiana zakupów (`LoanFromPurchases` - lista zakupów, suma, ostrzeżenia, różnica kwoty) / propozycja (`LoanProposalReview` - ramka źródła, „Odrzuć propozycję”); szybkie liczby rat 12-60; panel „Wyliczenia” (suma rat, odsetki, prowizja, całkowity koszt, do zapłaty razem, terminy rat). Kwota kredytu = całkowita kwota z umowy (wypłacona); prowizja „W ratach” / „Zapłacona osobno” (`Loan.commissionFinanced`, pigułki widoczne przy prowizji > 0) - wzór w `loans/loanCost.ts` (`loanCostBreakdown`, wspólny z harmonogramem): w ratach odsetki = raty − kwota − prowizja, osobno odsetki = raty − kwota i prowizja dochodzi do „Do zapłaty razem”. Harmonogram: „Wpłaty a harmonogram” (różnica zapłaconych rat) i „Koszt po wpłatach” tylko, gdy wpłaty różnią się od rat Opłata: częstotliwość jako pigułki z `GET /fee/frequency`, „Kwota jednej wpłaty”, ramka „Harmonogram” (N × kwota, razem, terminy co `frequencyNumber` miesięcy), kopia (`?copyFromId=`), nr umowy / konta w zwijanej sekcji. W edycji pola harmonogramu zablokowane
- **Harmonogram z banku** (kredyt): sekcja „Harmonogram” w formularzu nowego kredytu - „Równe raty” albo „Z harmonogramu banku” (`loans/LoanScheduleImport.vue`, wspólny z oknem `loans/LoanScheduleUpdateDialog.vue`): pliki (upuszczenie, „Wybierz pliki”, Ctrl+V ze zrzutem poza polami tekstowymi; zdjęcia > 4 MB zmniejszane `prepareCoverImage`) i/lub wklejony tekst → `useParseLoanScheduleMutation` (`POST /finance/loan/schedule/parse`, multipart z nadpisanym `Content-Type` jak w wyszukiwaniu po okładce; AI w backendzie, nic nie zapisuje) → podgląd z edycją / usunięciem wiersza i podpowiedzią brakującej raty wyliczonej z sald. Kontrole (`loans/scheduleChecks.ts`) to kopia reguł backendowego `LoanScheduleNormalizer` - liczone od nowa po każdej zmianie; `notes` z backendu (powtórzone wiersze, uwagi modelu) tylko wyświetlane. Raty idą w `installmentList` przy `POST` (pusta lista = równe raty); liczba rat / pierwsza rata / kwota raty wtedy zablokowane („z harmonogramu”), kwoty kredytu odczyt nie wpisuje (Inbank podaje ją z prowizją). Pola kredytu we wszystkich trybach: oprocentowanie + Stałe / Zmienne, RRSO, data wypłaty, koszt ubezpieczenia (płacony osobno, liczony do kosztu). Raty mają opcjonalne `principalAmount` / `interestAmount` / `balanceAfter` (saldo PO racie); `Loan.scheduleSource` ustawia backend. Strona harmonogramu (`paymentSchedule.ts` → `hasSplit`, `principalLeft`): kolumny Kapitał / Odsetki / Saldo po (telefon: druga linijka), kafelek „Kapitał do spłaty”, „Zaktualizuj harmonogram” (`PUT /finance/loan/{id}/schedule` - raty po numerze, wpłaty zostają, brak zapłaconej raty blokuje zapis). `loanCostBreakdown`: przy harmonogramie z banku suma rat z rat, a odsetki z rat odsetkowych
- **Karty** (`cards/CardsView`): kafelki - obrazek karty (`imageUrl`, bez niego neutralny prostokąt z bankiem i końcówką numeru), etykiety Wspólna (`multi`) / Nieaktywna / Wygasa (`cardDisplay.ts`: `cardTypeDescription`, `cardExpiry`, `cardCycleExample`), „Do spłaty” = niespłacone zakupy na karcie wszystkich osób (jedno `usePurchasesPageQuery` `status=TO_PAY`, grupowane po `idCard`), limit, właściciel, „+ Zakup tą kartą” (`Purchase` z `?cardId=` - `PurchaseView` ustawia kartę i właściciela, gdy karta nie jest wspólna). Filtry: status (`localStorage.selectedFilterCards`, domyślnie Aktywne), osoba (karty osoby + wspólne). Uprawnienia kart = rola „Ogólne” (ROLE_FINANCE): pigułki osób przy `hasAccessFinanceReadAll` (FINANCE_READ_ALL), wybór właściciela w formularzu przy `hasAccessFinanceWriteAll` (FINANCE_WRITE_ALL) - nie uprawnienia Płatności. Formularz (`CardView`): sekcje Karta / Rozliczenie (typ jako dwa kafelki, przykład terminu dla dzisiejszego zakupu - tylko dzień miesiąca, jak backend) / Właściciel i ważność; podgląd karty z prawej
- **Banki** (`banks/BanksView`, `BankView`): kafelki z „W czym używany” (`useBankUsage` - pokazywane tylko AKTYWNE karty i NIESPŁACONE kredyty, po jednej linijce, nadmiar w `title`; nieaktywne / spłacone liczone w `hiddenCount`); bank bez aktywnego użycia wyszarzony („można usunąć” albo „tylko nieaktywne karty i spłacone kredyty”); usuwanie zablokowane, gdy bank ma jakąkolwiek kartę albo kredyt (`isUsed`; backend: 423). Formularz: `NipGusLookupPanel` (uzupełnienie z GUS po NIP), kontakt, adres; w edycji panel „Używany w” z linkami (karta → formularz, kredyt → harmonogram) i „Usuń bank”
- **Propozycje z e-maila** (`loanProposals/LoanProposalsView`): karty (Kredyt / Zakup - propozycja może mieć oba), pigułki statusu (Do przejrzenia z liczbą - klucz jak dzwonek), wyszukiwanie; Przejrzyj → `LoanProposalReview` / `PurchaseProposalReview`, Odrzuć, Usuń (błędne / odrzucone), przy zaakceptowanych link do utworzonego kredytu / zakupu
- **Osoba**: `_shared/useFinancePerson(canViewOthers)` + `FinancePersonPills` - domyślnie zalogowany (`useMyProfileQuery`), przy komplecie uprawnień *_READ_ALL pigułki z innymi osobami
- **Tablica** (`home/FinanceHomeView`): kafelki bieżącego miesiąca, raty miesiąca (`payments/MonthInstallmentList` - grupy Po terminie / Do zapłaty / Opłacone, w grupie rosnąco wg `paymentDay`; logika w `payments/monthPayments.ts`, używana też przez `features/home/financeMonthSummary.ts`), „Zapłać” przez `payments/PayInstallmentDialog` (`open(payment, installment)`, kopia raty - nie zmienia cache; opcja karty kredytowej), `home/CardsToPayCard` (bieżące zakupy po terminie + karcie), `home/MonthTransactionsCard` (przychody / wydatki / bilans + top 3 kategorie), `home/FinanceYearCharts` (rok: sumy do spłaty + wszystkie wykresy, `computed` z zapytań). Płatności - zasada: pozycje zawsze rosnąco wg dnia płatności
- **Płatności** (`payments/PaymentsView`): widok „Miesiąc” (domyślny; na telefonie jedyny - `useMediaQuery` lg) = `MonthSummaryTiles` (wspólne z Tablicą) + `MonthInstallmentList` + `YearMonthsBars` („Rok w skrócie”, klik = miesiąc) i widok „Rok” (od lg) = `PaymentsYearGrid` (siatka 12 miesięcy bez DataTable, komórka = kwota w kolorze stanu: w terminie / po terminie zapłacona / zaległa / do zapłaty; klik = zapłać / edytuj wpłatę; stopka razem / zapłacono / do zapłaty). Rok: filtr statusu kredytu / opłaty Do zapłaty (domyślny) / Spłacone / Wszystkie (to parametr `status` zapytania) i grupowanie Kredyty / Opłaty; wybór widoku, filtra i grupowania w `localStorage` (`financePaymentsView` / `financePaymentsYearFilter` / `financePaymentsYearGrouped`). Osoba: `useFinancePerson(hasAccessFinancePaymentReadAll)`. Menu „⋮”: harmonogram rat, edycja wpłaty, zmiana statusu całego kredytu / opłaty (`PaymentStatusConfirm`, `ask(payment)`). Wystawca (bank / firma) i link do strony płatności: `payments/usePaymentIssuer.ts`. Harmonogram jednego kredytu / opłaty: `payments/PaymentScheduleView` (trasy `PaymentLoan` / `PaymentFee`, prop `kind` + `id`, meta `mobileFormPage` - na telefonie własny nagłówek „←”); model wspólny dla obu w `payments/paymentSchedule.ts` (`scheduleFromLoan` / `scheduleFromFee`: stany rat, następna rata, postęp, wiersze „Informacje”); dane z `useLoanQuery` / `useFeeQuery` (mutacje rat unieważniają `detail`). Lista rat od lg ma wysokość prawej kolumny (podsumowanie + informacje, `ResizeObserver`), reszta pod „Pokaż więcej”. „Usuń wpłatę” = `PayInstallmentDialog.remove(payment, installment)`

**Device** — `features/device/`
```
devices/     DevicesView (+ DevicesFilters, useDevicesCatalog), DeviceDetailsPanel, DeviceActions, DeviceView,
             form/ (DeviceAiPanel + deviceAi, DeviceFilesField, DeviceParamsField + deviceParams), deviceStatus.ts
computers/   ComputersView (+ ComputerList, ComputerDetail, ComputerDialog, AddComponentDialog),
             computerModel.ts, componentTypes.ts
home/        DeviceHomeView, useDeviceDashboard, dashboard/*, dashboardTypes
_shared/     TheMenuDevice, DeviceMobileTopBar, DeviceBottomNav, DeviceMoreSheet, useDeviceSection, queryKeys,
             cloneEntities, storybook/
```
- **Nawigacja (jak Finanse)**: sekcje Tablica / Urządzenia / Komputery w `_shared/useDeviceSection.ts`; od md pasek sekcji + „Dodaj” (`deviceNewItems.ts`), telefon: dolny pasek + „Więcej”. `?new=1` na Komputerach otwiera okno nowego komputera
- **Tablica**: „Wymaga uwagi” (gwarancje / ubezpieczenia kończące się w 90 dni, niekompletne komputery, braki danych zwinięte), wykres kosztów wg lat (słupki skumulowane / linie; klik w rok → `Devices?year=`)
- **Spis** (`DevicesView`): Siatka / Lista, filtry z `useDevicesCatalog` (też z query `?warranty=` / `?year=`). **Karta urządzenia** (tylko do odczytu): Drawer sterowany `?device=<id>` (`useDeviceDetails`), zamontowany raz w `TheMenuDevice`
- **Formularz** (`DeviceView`, meta `mobileFormPage`): wypełniany raz na trasę (refetch nie nadpisuje zmian); data sprzedaży ustawia status INACTIVE; parametry edytowane w miejscu + „Wklej listę” (powtórzona nazwa blokuje zapis)
  - **Pliki wgrywają się dopiero przy „Zapisz”** (`DeviceFilesField.uploadPending()`; do tego czasu `blob:`) - porzucony formularz nie zostawia nic w S3. Zapis trwający po opuszczeniu strony jest dokańczany. Sprzątanie po nieudanym zapisie (`DELETE /v1/files/DEVICE_FILES/{klucz}`) idzie z `silentForbidden`; **klucz to nazwa z adresu `url` (z UUID), nie `FileInfo.name`**. Pliki odpięte w edycji kasuje z S3 backend (chyba że są zdjęciem urządzenia)
  - **„Uzupełnij z AI”** (`DeviceAiPanel`): zdjęcia / PDF / tekst → `POST /v1/devices/parse` (nic nie zapisuje; linków backend nie otwiera) → przegląd: nowe zaznaczone, różne „było → będzie” odznaczone (`deviceAi.ts`). Otwarty panel przejmuje Ctrl+V z plikiem. Z menu „⋮” urządzenia: `?ai=params`
- **Komputery**: lista + szczegóły, trasa `ComputerDetail` z `:type` (`desktop` / `laptop`) i `:id` - **desktopy i laptopy mają osobną numerację**, więc zawsze para typ + id (`computerLocation()`; także `DELETE /v1/computer/{id}?type=`). Zmiany podzespołów zapisują się od razu (mutacja wpisuje wynik do cache przed refetch). Wymagane sloty: procesor, płyta, RAM, dysk. `AddComponentDialog`: o slocie decyduje `Device.componentType` (pole „Podzespół” w formularzu, widoczne dla rodzaju z „desktop” - `devices/deviceComponent.ts`; wartości = `COMPONENT_TYPES.name`, enum `DeviceComponentType` w backendzie), bez niego dopasowanie po słowach w rodzaju i nazwie (`deviceFitsSlot`). Typu TABLET backend nie obsługuje
- Files: shared `useFilesStore`; „Wgraj pliki” z karty = `DeviceFilesDialog` z tym samym `DeviceFilesField`
- Dashboard recent changes: shared `useAuditStore` (lists from Query; audit fetch from Pinia)

**Admin** — `features/admin/` (`/admin/users`, `/admin/users/:id`, `/admin/logs` z zakładkami `?tab=history|live|levels`)
```
users/       UsersView (lista + konto, jak Autorzy), UserList, UserDetail, UserPrivileges, UserDialog, UserAvatar,
             api/usersApi, queries/, types, privileges.ts (ROLE_CATALOG, poziomy), userStatus.ts
logs/        LogsView (Tabs), api/{logsApi,liveLogsApi,logLevelsApi}, queries/, composables/useLiveLogs, types, logLevelStyles
  components/  LogsHistoryTab, LogsLiveTab, LogLevelsTab (tylko ROLE_ADMIN), LogsTable (wspólny DataTable), LogsMobileList,
               LogsHistoryFilterSheet, LogLevelFilter, LogLevelTag; composables/useCopyLogDetails (tabela + lista)
_shared/     queryKeys (adminKeys), AdminSectionBar
```
- **Użytkownicy** (ROLE_ADMIN, `features/admin/users`): konta zakłada tylko administrator - `UserDialog` bez hasła, z podpowiedzią loginu (`suggestUsername`), wykrywaniem zajętego loginu / e-maila na żywo (z „Pokaż konto”), „Uprawnienia jak u …” (`copyPrivileges` - kolejne wywołania, backend nie ma jednego endpointu) i zaznaczonym „Wyślij zaproszenie” (`POST /v1/user?sendInvitation=true`). Stan konta (`userStatus`): wyłączone (`enabled=false`) > zablokowane (`notLocked=false`) > zaproszony (brak `lastLoginDate`) > aktywne. Zaproszony: ramka z datami z `invitationSentAt` / `invitationExpiresAt` (także „link wygasł”) i „Wyślij zaproszenie ponownie”; aktywny: „Wyślij link do zmiany hasła” - oba `POST /v1/user/{id}/password-setup-link` (backend sam wybiera zaproszenie 72 h / nowe hasło 24 h). Logowanie: ostatnio, `googleLinked`, `passkeyCount` (tylko z listy `GET /v1/user`). Własnego konta nie da się wyłączyć, zablokować, usunąć ani odebrać sobie roli Administratora. Usunięcie konta z danymi w modułach → 423 z komunikatem backendu (podpowiada wyłączenie)
- **Gotcha:** `PUT /v1/user/update/lock/{id}?lock=` ustawia w backendzie `notLocked` - blokada to `lock=false` (`setUserLocked` odwraca)
- **Uprawnienia (wariant A)**: role z `GET /v1/user/role` pogrupowane wg `privileges.ts` (polskie nazwy, grupa, opis; nieznana rola → „Inne”); rola = `ToggleSwitch` (`POST` / `DELETE /v1/user/role?userID&roleID`), a dla ról z poziomami trzy `SelectButton` Odczyt / Zapis / Usuwanie: Brak · Własne (`READ`) · Wszystkie (`READ_ALL`) - `toLevel` / `fromLevel`, zapis od razu (`PUT /v1/user/role`, optymistycznie w cache). Nowa rola ma w backendzie poziomy `NULL`, więc `useAddUserRoleMutation` od razu ustawia „Własne” we wszystkich kolumnach. Zaznaczony poziom ma kolor primary przez `pt` (`[&.p-togglebutton-checked]:before:bg-primary!`)
- Kontrakt backendu: `homeoffice-backend/docs/LOGGING.md`. Historia: `{entries, truncated}`, zakres ≤ 7 dni (waliduj przed wysłaniem - backend błędy bindowania mapuje na 500), `to` wyłącznie
- **Telefon (< md, `useMediaQuery`)**: zamiast `LogsTable` - `LogsMobileList` (czas · poziom · klasa, komunikat w 2 liniach / 1 linii na żywo, dotknięcie rozwija szczegóły, stacktrace i „Kopiuj”; ERROR / WARN z paskiem z lewej). Historia: pasek z zakresem („Dziś” / „Ostatnia godzina” / „Ostatnie 7 dni” / „Własny zakres” - `activeRange` gaśnie, gdy daty zmienią się ręcznie) + „Filtry” z licznikiem, filtry w `LogsHistoryFilterSheet` (Drawer; wartości robocze z v-model zakładki), najnowsze na górze i „Pokaż więcej” po 50. Na żywo: zwarty pasek stanu, poziomy w przewijanym rzędzie (`LogLevelFilter scrollable`), lista z własnym kontenerem przewijania (`getScrollContainer()` jak w tabeli - `bindScroll` przy zmianie szerokości) i pływające „↓ N nowych” (wpisy z `id` większym niż ostatni widziany przy wyłączeniu auto-przewijania)
- Podgląd na żywo to **nie** `useQuery`: `useLiveLogs` = pętla `setTimeout` + kursor `after` + `AbortController`; dotyczy tylko instancji, z którą połączony jest frontend
- Poziomy loggerów: nadpisania wygasają po TTL (odliczanie po stronie UI), `DELETE` 404 = już przywrócone
- Wybór loggera: `TreeSelect` budowany z `GET /v1/logs/levels/loggers` przez `buildLoggerTree` (podział po kropce; wybieralne pakiety i klasy) + pole na nazwę ręczną jako fallback (lista nie jest kompletna); `ROOT` odfiltrowany w `fetchLoggers`; po PUT/DELETE unieważniane są `adminKeys.logLevels()` i `adminKeys.loggers()`
- Kolory poziomów tylko przez `logLevelStyles.ts` (tokeny Tailwind/Prime, light + dark)
- `.gitignore` ma regułę `logs` - wyjątek `!src/features/admin/logs/` jest potrzebny, nie usuwaj go

**Home** — `features/home/` (strona główna `/`, trasa `Home`)
- `HomeView`: powitanie (imię z `useMyProfileQuery`), `AttentionStrip` (pozycje z `useAppNotifications` z `count > 0` - jak dzwonek), siatka kart (od `lg` 3 kolumny)
- Karty: wspólna `ModuleCard` (nagłówek = link do strony głównej modułu, slot treści, slot `actions` z `ModuleCardAction`; `locked` = brak dostępu do modułu - przyciemniona, bez treści) + `FinanceHomeCard` / `LibraryHomeCard` / `DeviceHomeCard`
- Dane wyłącznie z istniejących zapytań modułów (te same klucze - przejście do modułu nie pobiera ich ponownie), każde z `enabled` = uprawnienie: Finanse - `usePaymentsByStatusYearQuery(ALL, rok)` → wpis mapy dla id zalogowanego → `summarizeMonthPayments` (`financeMonthSummary.ts`: tylko raty bieżącego miesiąca - opłacone / wszystkie, do zapłaty, lista nieopłaconych, po terminie na górze; rata opłacona = ma `paymentDate` jak w `UserPayments`; w płatności zamkniętej (`paymentStatus` PAID) nieopłacone raty są pomijane) + `usePurchasesSumToPayQuery`; Biblioteka - READ_NOW z bieżącego roku, `useBookStatisticsQuery`, `seriesWithNewBooks`; Urządzenia - aktywne urządzenia / komputery, wartość, ostatni zakup, `buildDeviceAlerts` + `buildComputerAlerts` (eksportowane z `useDeviceDashboard`)

**Auth** — `features/auth/` (logowanie, „Nie pamiętam hasła”, „Nowe hasło”; `views/Error503View` też używa `AuthLayout`)
- `AuthLayout`: strona bez `TheHeader` (meta `authPage` - `App.vue` chowa nagłówek klasą, żeby `ThemeSwitcher` nadal odczytał motyw przy starcie); od `lg` panel HomeOffice po lewej (stałe tło `#515455`, jasny tekst) + formularz (do 400 px), na telefonie pasek z logo nad formularzem; przełącznik motywu, linki /privacy i /terms
- `LoginView`: etykiety nad polami, błąd logowania (`authorizationStore.loginError`) jako `Message` nad formularzem (toast tylko przy błędzie startu serwera), Google (szerokość przycisku = kolumna, maks. 400), klucz dostępu
- `ForgotPasswordView` / `ResetPasswordView` w `AuthLayout`; nowe hasło z `PasswordRequirements` (`features/account/password/`, warunki z `PASSWORD_RULES` w `passwordApi.ts` - te same co `PASSWORD_STRENGTH_REGEX`, odhaczane na bieżąco, po próbie zapisu niespełnione na czerwono)
- Strony błędów (`src/views/`): 503 w `AuthLayout` (meta `authPage`, bez nagłówka - przy uśpionym serwerze dzwonek i profil nie odpowiadają) z `ServerStartProgress` i powrotem pod `?redirectTo=`; 403 w aplikacji (nagłówek / `AppMobileTopBar` zostają) z „Strona główna” i „Wstecz”
- `ServerStartProgress` (+ typ `ServerStartPhase` w `serverStart.ts`): kroki Sprawdzam → Uruchamiam → Czekam na aplikację → Loguję z licznikiem; na logowaniu pokazywany dopiero, gdy `ensureInstanceRunning` przejdzie dalej niż `checking` (serwer był uśpiony)

**Account** — `features/account/` (Ustawienia konta, `/account/settings`)
```
profile/     ProfileSection (GET/PUT /v1/user/me)
password/    PasswordSection (PUT /v1/user/me/password)
passkeys/    PasskeySection - WebAuthn passkey register/list/delete (see WebAuthn section below)
activity/    ActivitySection - last login + recent changes, read-only
_shared/     queryKeys (accountKeys)
```
- Same thin `api/` + `queryKeys` + `queries/use*Queries.ts`/`use*Mutations.ts` pattern as Library/Finance/Device, just lighter: no section bar (desktop navigation is `TheHeader`; phone: `AppMobileTopBar` with „←” + title), no per-domain Storybook fixtures yet

### Routing
- Defined in `src/router/index.ts`
- Auth guard prevents unauthenticated access: redirects to login with `?redirect=<fullPath>` (`LoginView` wraca tam po zalogowaniu - `readRedirect` z `features/auth/authRedirect.ts`, tylko ścieżki `/…`); zalogowany na `/login` → od razu pod `redirect` / stronę główną. Historii nawigacji w `localStorage` już nie ma
- Feature routes import from `@/features/library|finance|device/...`
- Share / błędy still use `@/views/...`; Admin users: `@/features/admin/users/UsersView.vue` (`/admin/privileges` → redirect); logowanie i reset hasła: `@/features/auth/...`; Admin logs: `@/features/admin/logs/...`
- Route meta: `mobileModuleBar` / `mobileFormPage` (Library), `mobileAppBar` / `mobileTitle` (strony HomeOffice) - see App shell
- Finance paths: `/finance` (Tablica), `/finance/<sekcja>` - `payments`, `purchases` (Do spłaty; `/all` Wszystkie), `transactions` (`/analysis`, `/import`), `loans`, `fees`, `proposals` (`/:id/loan` / `/:id/purchase`), `cards`, `banks`, `firms`; formularze `/finance/<sekcja>/:isEdit/:id`. Dawne ścieżki (`/home`, `/finances/...`, `/finance/loan/all`, … - także link w e-mailu z backendu) przekierowuje `LEGACY_FINANCE_ROUTES` w routerze po nazwie trasy z parametrami i query - nie usuwaj
- Device paths: `/devices` (Tablica), `/devices/list` (spis; formularz `/devices/list/:isEdit/:deviceId`), `/devices/computers` (`/:type/:id`). Dawne (`/homedevice`, `/devices/all`, `/devices/device/…`, `/devices/computer/all`) przekierowuje `LEGACY_DEVICE_ROUTES`

### Type System
- Strict TypeScript: target ES2020, ESNext modules
- Domain types: `features/<domain>/<slice>/types.ts`
- Shared cross-cutting: `src/types/` — e.g. `User`, `Firm`, `ActiveStatus`, `FileInfo`, `StatusType`, `Audit`, `CompanyLookup`
- Prefer `@/types/ActiveStatus` (not Finance cards) for ACTIVE/INACTIVE/ALL
- No `any` without justification
- Vue components use `<script setup lang="ts">` with inline type annotations

### HTTP Client
- Configured in `src/config/http-common.ts` (Axios)
- Environment-aware: `.env.development`, `.env.production`, `.env.docker`
- Feature `queryFn` / `mutationFn` call this client (or thin API wrappers around it)

### WebAuthn (passkeys)
- Login via fingerprint / Face ID / Windows Hello, alongside password and Google — added in `stores/authorization.ts` (`loginWithPasskey()`), `features/auth/LoginView.vue`, and `features/account/passkeys/` (register/list/delete while already logged in, like Google linking)
- Ceremony via `@simplewebauthn/browser` (`startRegistration()` / `startAuthentication()`) wrapped in `src/composables/useWebAuthn.ts` — turns a user-cancelled biometric prompt (`NotAllowedError`) into `null` instead of throwing; treat `null` as a silent no-op, not an error toast
- **Gotcha — no `/api` prefix:** `/webauthn/**` and `/login/webauthn` are hardcoded inside the backend's Spring Security WebAuthn filters, not under our `@RequestMapping`, so they must be called on the API **origin**, without the `/api` suffix from `VITE_API_BASE_URL`. `WEBAUTHN_BASE_URL` in `http-common.ts` strips a trailing `/api` for this — every WebAuthn call passes `{ baseURL: WEBAUTHN_BASE_URL, withCredentials: true }` (`withCredentials` is required: the ceremony's state lives in a session cookie between steps, separate from our JWT)
- Registration (JWT, already logged in): `POST /webauthn/register/options` → ceremony → `POST /webauthn/register`; list via `GET /webauthn/register`; remove via `DELETE /webauthn/register/{id}`
- Login (no JWT yet): `POST /webauthn/authenticate/options` → ceremony → `POST /login/webauthn` → `POST /webauthn/token` (this last call is what actually returns `{accessToken, refreshToken}`; `/login/webauthn` alone only confirms the ceremony) → `logUser()`, same as password/Google
- Those three login-flow endpoints are excluded from the Axios `Authorization`-header attach and from the 401 refresh/logout flow in `http-common.ts`, same treatment as `/auth/google`
- `rpId` is hardcoded backend-side to `focikhome.netlify.app` (prod) and `localhost` (dev, any port) — passkeys will **not** work on any other domain; this is a WebAuthn/backend constraint, not a frontend config issue
- Backend's `/webauthn/**` and `/login/webauthn` filter chain needs its own CORS config (separate from `/api/**`) allowing both the dev and prod frontend origins with credentials — if passkey calls fail with a CORS preflight error, that's where to look

### Storybook
- Config: `.storybook/main.ts`, `.storybook/preview.ts` (Pinia + VueQueryPlugin + PrimeVue + light/dark toolbar)
- Stories: `*.stories.ts` next to components (Shared UI + Library + Finance + Device + Home / Auth / Account / Admin)
- Fixtures: `features/<domain>/_shared/storybook/fixtures.ts`
- Helpers: `src/stories/utils/{library,finance,device,admin}Storybook.ts` — mock auth + `queryClient.setQueryData` (admin: lista użytkowników, role, uprawnienia; fixtures w `features/admin/_shared/storybook/` - także wpisy logów)
- Finance: historie komponentów z propsami, pogrupowane `Finance/Payments|Purchases|Transactions|Shared` - fixtures `mockYearPayments(rok)` (raty całego roku względem dzisiejszej daty: opłacone, jedna po terminie, zaległa i do zapłaty w bieżącym miesiącu), `mockTransactions` (lipiec 2026, ten sam klucz `between` co w `setupFinanceStorybookStores`), `mockCategories`, `mockFirms`, `mockFlowData`; komponenty czytające kategorie / firmy / banki (`TransactionRow`, `TransactionFilterBar`, `MonthInstallmentList`, `PaymentsYearGrid`) wołają `setupFinanceStorybookStores()` w `setup`
- Historie bez danych z API (propsy): `features/home/ModuleCard`, `features/auth/ServerStartProgress`, `features/account/password/PasswordRequirements`, `features/admin/logs/components/LogsMobileList`, `features/admin/users/UserList`
- `.storybook/main.ts` usuwa wtyczkę PWA z konfiguracji Vite - inaczej `build-storybook` pada na limicie precache (2 MiB) dla plików Storybooka
- Library covers in Storybook use local `sample-cover.jpg` (S3 URLs may 403)

## UI & Styling

### Theme System
- **Switcher component** (`ThemeSwitcher.vue`) applies class `dark` or `light` to `<html>`
- Tailwind 4: `@custom-variant dark` in `src/assets/tailwind.css` (selector `[class="dark"]`; config via CSS, no `tailwind.config.js`) activates `dark:` variants
- **Gotcha (`dark:` + pseudo-element):** `@custom-variant dark` = `&:where(...)`, so `dark:` inside a rule whose selector ends in `::before` / `::after` produces an invalid selector and is silently dropped (seen: checked `SelectButton` white-on-white in dark mode). Put the variants on the element instead: `.x { @apply before:bg-… dark:before:bg-…; }` (see `assets/primevue/togglebutton.css`)
- Scoped `<style>` with `@apply` needs `@reference "<relative path>/assets/tailwind.css";` as its first line (Tailwind 4); `tailwindcss-primeui` is loaded via `@plugin` in `tailwind.css`; PostCSS uses only `@tailwindcss/postcss`
- **`TheHeader.vue` exception:** its own background is hardcoded dark (`#515455`) regardless of theme — content placed directly in the header (e.g. `NotificationsBell`, `ThemeSwitcher`) must use fixed light-on-dark colors (e.g. `text-surface-0`, `text-primary`), not theme-relative `dark:` pairs, or it goes invisible in light mode

### Color Palette: Prime Surface Tokens
Always use **Surface tokens** for consistent theming (light and dark):
- **Text:** `text-surface-600 dark:text-surface-400` (default), adjust tone per context
- **Background:** `bg-surface-0 dark:bg-surface-950` (cards), `bg-surface-100 dark:bg-surface-900` (sections)
- **Borders:** `border-surface-200 dark:border-surface-700` (default), `border-surface-300 dark:border-surface-600` (form inputs)
- **Focus/Accent:** Use `primary` for interactive elements (PrimeVue buttons, form focus)
- **Errors:** `text-red-600 dark:text-red-400`, `border-red-500 dark:border-red-400`
- Never hardcode colors like `#121212`, `#fff`, etc. — always account for both light and dark modes

### PrimeVue Styling
- **Preset:** integrated via `tailwindcss-primeui` and CSS imports in `src/assets/`
- **Pass-through (pt) prop:** preferred over `<style scoped>` with `:deep()` for theme consistency
  - Example: `<PButton pt={{ root: { class: 'bg-primary text-white dark:bg-primary-700' } }} />`
- If using scoped styles, apply `@apply` with Surface tokens and `dark:` variants, never hex colors

## Code Organization & Conventions

### Utilities & Services
- **`UtilsService`** (`src/service/UtilsService.ts`): centralized helper functions
  - Format currency, dates, account masking, deadline calculations
  - Prefetch helpers: `getTypesForLibrary` / `getTypesForFinance` / `getTypesForDevice`
  - Before writing a local helper (format, enum translation, etc.), check `UtilsService` first — reuse or extend
  - Add new shared utilities to `UtilsService`, not scattered across components
- **`TranslationService`** (`src/service/TranslationService.ts`): enum labels & translations
- Feature helpers under `features/<domain>/...` (e.g. audiobook availability, transaction enrichment)

### Component Patterns
- Use `<script setup>` with TypeScript
- Props are explicitly typed
- Emitted events typed (Vue 3.3+)
- Library / Finance / Device: server data via TanStack Query; UI-only local refs / rare Pinia UI stores
- Share / Admin: Pinia for shared/legacy server state
- Dialogs keep local open/draft state in the component unless a store is already established
- Prefer `pt` over scoped `:deep()` for PrimeVue theming

### Naming Conventions
- Components: PascalCase (e.g. `PaymentDialog.vue`, `ReadNowCard.vue`)
- Shared Pinia stores: camelCase with `use` prefix (e.g. `stores/firms.ts` → `useFirmsStore()`)
- Query hooks: `useBooksPageQuery`, `useCreateAuthorMutation`, `useDevicesListQuery`
- Types: PascalCase
- Routes: kebab-case paths (e.g. `/finance/loans`), PascalCase route names (e.g. `Loans`)

### TypeScript Strictness
- No implicit `any`; all function parameters and return types typed
- Unused variables/parameters flagged as errors
- Union types preferred over function overloading when feasible
- Use `null` for "no value" in types; distinguish from `undefined` if semantically important

## Cursor Rules

These rules in `.cursor/rules/` enforce project-specific practices:

1. **Language Rule** — Always respond in Polish
2. **UtilsService Rule** — Check `src/service/UtilsService.ts` before writing helper functions; extend it for shared utilities
3. **Theme & Surface Rule** — Use Prime Surface tokens for all colors; never hardcode hex values; always support light + dark modes with `dark:` variants; prefer `pt` prop over scoped styles

## Environment & Configuration

- **Dev server:** `npm run dev` starts on default Vite port (usually 5173)
- **Storybook:** `npm run storybook` → http://localhost:6006
- **Environment files:** `.env.development`, `.env.production`, `.env.docker` (configure backend URLs, API keys, etc.)
- **Build modes:**
  - `npm run build` → production (uses `.env.production`)
  - `npm run build:docker` → Docker build (uses `.env.docker`)
- **TypeScript build info** cached in `node_modules/.tmp/tsconfig.app.tsbuildinfo` — safe to delete if build cache is corrupted

## Common Tasks

- **Add Library/Finance/Device API/query:** `api/` + keys in `_shared/queryKeys.ts` + hooks in `queries/` + use in the view
- **Add a feature view:** under `features/<domain>/<slice>/`, register route to that file
- **Add Share/Admin view:** `src/views/...`, Pinia store in `src/stores/` if needed
- **Add a reusable shared component:** `src/components/ComponentName.vue` (+ optional `*.stories.ts`)
- **Add a notification source to the global bell:** create `features/<domain>/_shared/notifications.ts` with `use<Domain>Notifications()` (returns `AppNotification[]`, always-present entry even at `count: 0`) reusing existing Query hooks, then register it in `src/composables/useAppNotifications.ts`
- **Add a utility function:** prefer `UtilsService` for cross-feature helpers
- **Storybook stub:** fixtures in feature `_shared/storybook/` + `setup*StorybookStores()` with `setQueryData`
- **Style a view:** Tailwind + Surface tokens; PrimeVue `pt` where possible
- **Format before commit:** `npm run format`

## Notes

- The app is fully in Polish (UI text, locale setup, Cursor rules)
- Git user is "Tomek" — commits attributed accordingly
- Version: 3.18.0 (see `package.json`)
- No unit/e2e test framework in app code; Storybook is the component catalog (not a full test suite)
- Do **not** reintroduce Pinia server-state for Library / Finance / Device; do **not** leave compatibility shims in `src/types` or `src/stores` for moved modules
- Share and audit are **not** on TanStack Query yet — do not migrate them unless explicitly asked
- Router may log navigations (`console.log('ROUTE to: '...)`) — safe to remove if noise
