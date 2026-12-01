import type { BookQueryIntent, SeriesAnswerStatus, SeriesVolume } from '@/features/library/catalog/types';

/** Limit długości zapytania narzucony przez backend (dłuższe = 400 bez ciała). */
export const BOOK_SEARCH_MAX_LENGTH = 500;

/** Intencja słowami, do sekcji „Zrozumiałem…”. */
export const BOOK_QUERY_INTENT_LABELS: Record<BookQueryIntent, string> = {
  FIND_BOOK: 'szukam książki',
  SERIES_ALL: 'wszystkie z cyklu',
  SERIES_UNREAD: 'nieprzeczytane z cyklu',
  SERIES_NEXT: 'następna z cyklu',
};

/** Klikalne przykłady zdań (chipy) - tylko wpisują tekst do pola. */
export const BOOK_SEARCH_EXAMPLES: string[] = [
  'Znajdź mi książkę Rodzinny interes autora Chmielarz',
  'Znajdź wszystkie książki z cyklu Bezimienny',
  'Znajdź wszystkie książki z cyklu Bezimienny, których nie przeczytałem',
  'Znajdź następną książkę z cyklu Bezimienny',
];

/** Przykłady dla konkretnego cyklu (widok cykli) - te same zdania, co przyciski szybkich pytań. */
export function buildSeriesExamples(seriesTitle: string): string[] {
  return (['SERIES_NEXT', 'SERIES_UNREAD', 'SERIES_ALL'] as const).map(intent =>
    buildSeriesSentence(intent, seriesTitle)
  );
}

/** Najwyżej tyle przykładów na stronie głównej - chipy mają podpowiadać, nie zasłaniać pola. */
const HOME_EXAMPLES_LIMIT = 4;

/**
 * Przykłady na stronę główną Library z kontekstu użytkownika: ogólne „znajdź książkę”, następny tom
 * cykli czytanych teraz (do 2) i nieprzeczytane z cyklu z nowościami (1); wolne miejsca uzupełnia reszta.
 * Bez kontekstu - przykłady domyślne.
 */
export function buildHomeExamples(readingSeriesTitles: string[], newBooksSeriesTitles: string[]): string[] {
  const reading = [...new Set(readingSeriesTitles)].map(title => buildSeriesSentence('SERIES_NEXT', title));
  const newBooks = [...new Set(newBooksSeriesTitles)].map(title => buildSeriesSentence('SERIES_UNREAD', title));
  if (reading.length + newBooks.length === 0) return BOOK_SEARCH_EXAMPLES;

  const slots = HOME_EXAMPLES_LIMIT - 1;
  const picked = [...reading.slice(0, 2), ...newBooks.slice(0, 1)];
  const leftovers = [...reading.slice(2), ...newBooks.slice(1)];
  return [BOOK_SEARCH_EXAMPLES[0], ...picked, ...leftovers].slice(0, slots + 1);
}

/** Filtry katalogu, z których powstaje pytanie, gdy w bibliotece nic nie znaleziono. */
export interface CatalogSearchContext {
  global: string | null;
  title: string | null;
  author: string | null;
  series: string[] | null;
}

/**
 * Przykłady dla pustej listy książek (katalog): zdanie z wpisanych filtrów - tytuł + autor,
 * sam tytuł albo fraza globalna, a przy jednym wybranym cyklu pytania o jego tomy.
 * Pierwsze zdanie jest najlepszym dopasowaniem (trafia od razu do pola). Bez filtrów tekstowych - pusto.
 */
export function buildCatalogExamples(context: CatalogSearchContext): string[] {
  const title = context.title?.trim() || null;
  const author = context.author?.trim() || null;
  const global = context.global?.trim() || null;
  const examples: string[] = [];
  if (title) examples.push(buildFindBookSentence(title, author));
  else if (author) examples.push(`Znajdź mi książkę autora ${author}`);
  if (global) examples.push(`Znajdź mi książkę ${global}`);
  if (context.series?.length === 1) {
    examples.push(buildSeriesSentence('SERIES_ALL', context.series[0]));
    examples.push(buildSeriesSentence('SERIES_NEXT', context.series[0]));
  }
  return [...new Set(examples)];
}

/** Zdanie „znajdź książkę” z tytułu i (opcjonalnie) autora - np. do poprawienia tego, co odczytano ze zdjęcia. */
export function buildFindBookSentence(title: string, author: string | null): string {
  return author ? `Znajdź mi książkę ${title} autora ${author}` : `Znajdź mi książkę ${title}`;
}

/** Nazwy serwisów źródłowych do wyświetlenia. */
const BOOK_SOURCE_LABELS: Record<string, string> = {
  lubimyczytac: 'lubimyczytac.pl',
  bookbeat: 'BookBeat',
};

export function getBookSourceLabel(source: string): string {
  return BOOK_SOURCE_LABELS[source] ?? source;
}

/**
 * Zdanie ponawiające pytanie o cykl z dokładnym tytułem, z zachowaniem intencji
 * (np. po wyborze opcji przy AMBIGUOUS_SERIES).
 */
export function buildSeriesSentence(intent: BookQueryIntent, seriesTitle: string): string {
  switch (intent) {
    case 'SERIES_NEXT':
      return `Znajdź następną książkę z cyklu ${seriesTitle}`;
    case 'SERIES_UNREAD':
      return `Znajdź wszystkie książki z cyklu ${seriesTitle}, których nie przeczytałem`;
    case 'SERIES_ALL':
    case 'FIND_BOOK':
      return `Znajdź wszystkie książki z cyklu ${seriesTitle}`;
  }
}

/**
 * Komunikat dla `series.status` innego niż `OK` (pytania o cykle nie dają błędów HTTP).
 * `lastRead` rozróżnia NO_NEXT_VOLUME: przeczytany ostatni tom vs. czytany właśnie ostatni tom (READING).
 */
export function getSeriesStatusMessage(
  status: Exclude<SeriesAnswerStatus, 'OK'>,
  title: string | null,
  lastRead: SeriesVolume | null = null
): string {
  const seriesName = title ? `cyklu »${title}«` : 'tego cyklu';
  switch (status) {
    case 'SERIES_NAME_MISSING':
      return 'Nie rozpoznałem nazwy cyklu. Powiedz np. »znajdź następną książkę z cyklu Bezimienny«.';
    case 'SERIES_NOT_FOUND':
      return 'Nie mam w bibliotece takiego cyklu. Sprawdź nazwę albo dodaj cykl.';
    case 'AMBIGUOUS_SERIES':
      return 'Pasuje kilka cykli, wybierz właściwy:';
    case 'NO_SUPPORTED_SOURCE':
      return `${title ? `Cykl »${title}«` : 'Ten cykl'} nie ma adresu z obsługiwanego serwisu (potrzebny lubimyczytac.pl).`;
    case 'SOURCE_UNAVAILABLE':
      return 'Nie udało się pobrać listy tomów. Spróbuj za chwilę.';
    case 'NOT_ORDERED':
      return 'Ten cykl nie ma numerów tomów, więc nie wskażę następnej książki. Mogę pokazać wszystkie.';
    case 'NO_NEXT_VOLUME':
      return lastRead?.status === 'READING'
        ? `Czytasz ostatni znany tom ${seriesName}.`
        : `Przeczytano wszystkie znane tomy ${seriesName}.`;
  }
}
