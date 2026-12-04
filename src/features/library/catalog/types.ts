import type { Author } from '@/features/library/authors/types';
import type { Series } from '@/features/library/series/types';
import type { ReadingStatus } from '@/features/library/shelf/types';

export type { Author } from '@/features/library/authors/types';
export type { Series } from '@/features/library/series/types';

export interface Category {
  id: number;
  name: string;
}

export interface Book {
  id: number;
  series: Series | null;
  authors: Author[];
  categories: Category[];
  title: string;
  description: string;
  cover: string;
  bookInSeriesNo: string;
  /**
   * Tylko z `GET /book/page`: najważniejszy status książki na mojej półce (READ_NOW > NOT_READ > READ),
   * `null` = nie ma jej na półce. Inne endpointy go nie zwracają.
   */
  shelfStatus?: ReadingStatus | null;
}

//
// Wyszukiwanie zdaniem: POST /v1/library/book/search/text (kontrakt: homeoffice-backend/docs/BOOK_SEARCH.md)
//
export type BookQueryIntent = 'FIND_BOOK' | 'SERIES_ALL' | 'SERIES_UNREAD' | 'SERIES_NEXT';

export interface BookSearchResult {
  title: string;
  /** Np. "Jan Kowalski, Anna Nowak". */
  authors: string;
  cover: string | null;
  /** Adres do GET /v1/library/book/url?url=... */
  url: string;
  /** 'lubimyczytac' | 'bookbeat' */
  source: string;
  series: string | null;
  /** Tekst, np. "4" albo "15.5" - nie parsować. */
  bookInSeriesNo: string | null;
  /** Id książki z katalogu o tym samym tytule i autorze; null = nie ma jej w katalogu (tylko /search/text i /search/image). */
  bookId?: number | null;
}

export interface BookTextSearchQuery {
  title: string | null;
  author: string | null;
  /** Podpowiedź dla półki; wartości jak w enumie EditionType. */
  editionType: 'BOOK' | 'EBOOK' | 'AUDIOBOOK' | null;
  /** Podpowiedź dla półki; wartości jak w enumie OwnershipStatus. */
  ownershipStatus: 'HAVE' | 'WANT' | 'READ_ONLY' | null;
  series: string | null;
}

export type SeriesVolumeStatus = 'READ' | 'READING' | 'ON_SHELF' | 'NOT_IN_LIBRARY';

export interface SeriesVolume {
  /** Tekst; bywa ułamkowy ("15.5"), zduplikowany albo null - nie parsować i nie sortować. */
  number: string | null;
  title: string;
  authors: string | null;
  cover: string | null;
  /** null = książka jest w bibliotece użytkownika, a źródło jej nie zwróciło. */
  url: string | null;
  status: SeriesVolumeStatus;
  /** Id książki w katalogu, gdy użytkownik ją ma. */
  bookId: number | null;
}

export type SeriesAnswerStatus =
  | 'OK'
  | 'SERIES_NAME_MISSING'
  | 'SERIES_NOT_FOUND'
  | 'AMBIGUOUS_SERIES'
  | 'NO_SUPPORTED_SOURCE'
  | 'SOURCE_UNAVAILABLE'
  | 'NOT_ORDERED'
  | 'NO_NEXT_VOLUME';

export interface SeriesAnswer {
  status: SeriesAnswerStatus;
  title: string | null;
  url: string | null;
  /** Tytuły cykli przy AMBIGUOUS_SERIES. */
  options: string[];
  /** SERIES_ALL / SERIES_UNREAD (już posortowane po numerze). */
  volumes: SeriesVolume[];
  /** SERIES_NEXT */
  lastRead: SeriesVolume | null;
  /** SERIES_NEXT */
  next: SeriesVolume | null;
}

export interface BookTextSearchResponse {
  intent: BookQueryIntent;
  /** To, co backend zrozumiał z tekstu. */
  query: BookTextSearchQuery;
  /** FIND_BOOK (dla intencji cyklu puste). */
  candidates: BookSearchResult[];
  /** Jeden z candidates albo null (= niejednoznaczne, nic nie zaznaczać). */
  bestMatch: BookSearchResult | null;
  /** Intencje cyklu (dla FIND_BOOK null). */
  series: SeriesAnswer | null;
}

/** Podpowiedzi z zapytania przekazywane do formularza półki (UserBook). */
export type BookShelfHints = Pick<BookTextSearchQuery, 'editionType' | 'ownershipStatus'>;
