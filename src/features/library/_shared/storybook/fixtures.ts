import type { Author } from '@/features/library/authors/types';
import type { Bookstore } from '@/features/library/bookstores/types';
import type {
  Book,
  BookSearchResult,
  BookTextSearchQuery,
  BookTextSearchResponse,
  Category,
  SeriesAnswer,
  SeriesAnswerStatus,
  SeriesVolume,
} from '@/features/library/catalog/types';
import type { Series } from '@/features/library/series/types';
import { EditionType, OwnershipStatus, ReadingStatus, type UserBook } from '@/features/library/shelf/types';
import sampleCoverUrl from './sample-cover.jpg';

export const mockAuthors: Author[] = [
  { id: 1, firstName: 'Andrzej', lastName: 'Sapkowski' },
  { id: 2, firstName: 'Brandon', lastName: 'Sanderson' },
];

export const mockCategories: Category[] = [
  { id: 1, name: 'Fantasy' },
  { id: 2, name: 'Przygoda' },
];

export const mockSeries: Series[] = [
  {
    id: 1,
    title: 'Wiedźmin',
    description: 'Saga o Wiedźminie',
    url: 'https://lubimyczytac.pl/cykl/123',
    checkDate: new Date('2026-07-01'),
    hasNewBooks: true,
  },
  {
    id: 2,
    title: 'Archiwum Burzowego Światła',
    description: 'Roshar i zaklęte ostrza',
    url: 'https://lubimyczytac.pl/cykl/456',
    checkDate: new Date('2026-06-18'),
    hasNewBooks: false,
  },
];

export const mockBookstores: Bookstore[] = [
  { id: 2, name: 'Legimi', url: 'https://www.legimi.pl' },
  { id: 7, name: 'Audioteka', url: 'https://audioteka.com' },
  { id: 8, name: 'Storytel', url: 'https://www.storytel.com' },
];

export const mockBook: Book = {
  id: 101,
  title: 'Ostatnie życzenie',
  description: 'Pierwszy tom opowiadań o Geralcie.',
  cover: sampleCoverUrl,

  series: mockSeries[0],
  authors: [mockAuthors[0]],
  categories: [mockCategories[0]],
  bookInSeriesNo: '1',
};

export const mockBookWithoutCover: Book = {
  ...mockBook,
  id: 202,
  title: 'Słowa światłości',
  cover: '',
  series: mockSeries[1],
  authors: [mockAuthors[1]],
  bookInSeriesNo: '2',
};

//
// Wyszukiwanie zdaniem (POST /v1/library/book/search/text)
//
export const mockSearchCandidates: BookSearchResult[] = [
  {
    title: 'Rodzinny interes',
    authors: 'Wojciech Chmielarz',
    cover: sampleCoverUrl,
    url: 'https://lubimyczytac.pl/ksiazka/5100001/rodzinny-interes',
    source: 'lubimyczytac',
    series: 'Bezimienny',
    bookInSeriesNo: '4',
  },
  {
    title: 'Rodzinny interes',
    authors: 'Anna Nowak, Jan Kowalski',
    cover: null,
    url: 'https://lubimyczytac.pl/ksiazka/4200002/rodzinny-interes',
    source: 'lubimyczytac',
    series: null,
    bookInSeriesNo: null,
  },
  {
    title: 'Rodzinny interes',
    authors: 'Wojciech Chmielarz',
    cover: sampleCoverUrl,
    url: 'https://www.bookbeat.com/pl/book/rodzinny-interes-123456',
    source: 'bookbeat',
    series: 'Bezimienny',
    bookInSeriesNo: '4',
  },
];

const mockTextSearchQuery: BookTextSearchQuery = {
  title: null,
  author: null,
  editionType: null,
  ownershipStatus: null,
  series: null,
};

/** FIND_BOOK z jednoznacznym `bestMatch` (podany autor). */
export const mockTextSearchFindBook: BookTextSearchResponse = {
  intent: 'FIND_BOOK',
  query: {
    ...mockTextSearchQuery,
    title: 'Rodzinny interes',
    author: 'Chmielarz',
    editionType: 'AUDIOBOOK',
    ownershipStatus: 'READ_ONLY',
  },
  candidates: mockSearchCandidates,
  bestMatch: mockSearchCandidates[0],
  series: null,
};

/** FIND_BOOK bez autora: kilka książek, nic nie zaznaczamy. */
export const mockTextSearchFindBookAmbiguous: BookTextSearchResponse = {
  ...mockTextSearchFindBook,
  query: { ...mockTextSearchQuery, title: 'Rodzinny interes' },
  bestMatch: null,
};

export const mockTextSearchFindBookEmpty: BookTextSearchResponse = {
  ...mockTextSearchFindBookAmbiguous,
  candidates: [],
};

export const mockTextSearchTitleNotRecognized: BookTextSearchResponse = {
  ...mockTextSearchFindBookEmpty,
  query: mockTextSearchQuery,
};

/** Po jednym tomie w każdym statusie + numer ułamkowy, duplikat numeru, brak numeru i brak adresu. */
export const mockSeriesVolumes: SeriesVolume[] = [
  {
    number: '0',
    title: 'Prosta sprawa',
    authors: 'Wojciech Chmielarz',
    cover: sampleCoverUrl,
    url: 'https://lubimyczytac.pl/ksiazka/5000000/prosta-sprawa',
    status: 'READ',
    bookId: 101,
  },
  {
    number: '1',
    title: 'Wilkołak',
    authors: 'Wojciech Chmielarz',
    cover: sampleCoverUrl,
    url: 'https://lubimyczytac.pl/ksiazka/5000001/wilkolak',
    status: 'READING',
    bookId: 102,
  },
  {
    number: '1',
    title: 'Wilkołak (wydanie specjalne)',
    authors: 'Wojciech Chmielarz',
    cover: null,
    url: null,
    status: 'ON_SHELF',
    bookId: 103,
  },
  {
    number: '2.5',
    title: 'Dług honorowy',
    authors: 'Wojciech Chmielarz',
    cover: sampleCoverUrl,
    url: 'https://lubimyczytac.pl/ksiazka/5000002/dlug-honorowy',
    status: 'NOT_IN_LIBRARY',
    bookId: null,
  },
  {
    number: null,
    title: 'Opowiadanie bez numeru',
    authors: null,
    cover: null,
    url: null,
    status: 'NOT_IN_LIBRARY',
    bookId: null,
  },
];

const mockSeriesAnswerBase: SeriesAnswer = {
  status: 'OK',
  title: 'Bezimienny',
  url: 'https://lubimyczytac.pl/cykl/20916/bezimienny',
  options: [],
  volumes: [],
  lastRead: null,
  next: null,
};

/** Odpowiedź OK dla SERIES_ALL / SERIES_UNREAD. */
export const mockSeriesAnswerVolumes: SeriesAnswer = { ...mockSeriesAnswerBase, volumes: mockSeriesVolumes };

/** SERIES_UNREAD, gdy wszystko przeczytane (pusta lista przy OK). */
export const mockSeriesAnswerEmpty: SeriesAnswer = mockSeriesAnswerBase;

/** Odpowiedź OK dla SERIES_NEXT. */
export const mockSeriesAnswerNext: SeriesAnswer = {
  ...mockSeriesAnswerBase,
  lastRead: mockSeriesVolumes[0],
  next: mockSeriesVolumes[3],
};

/** SERIES_NEXT, gdy tom jest w trakcie czytania: READING liczy się jak przeczytany, więc to on jest lastRead. */
export const mockSeriesAnswerNextReading: SeriesAnswer = {
  ...mockSeriesAnswerBase,
  lastRead: mockSeriesVolumes[1],
  next: mockSeriesVolumes[3],
};

/** NO_NEXT_VOLUME, gdy czytany jest właśnie ostatni znany tom. */
export const mockSeriesAnswerNoNextReading: SeriesAnswer = {
  ...mockSeriesAnswerBase,
  status: 'NO_NEXT_VOLUME',
  lastRead: mockSeriesVolumes[1],
};

/** Po jednej odpowiedzi dla każdego `series.status` innego niż OK. */
export const mockSeriesAnswerByStatus: Record<Exclude<SeriesAnswerStatus, 'OK'>, SeriesAnswer> = {
  SERIES_NAME_MISSING: { ...mockSeriesAnswerBase, status: 'SERIES_NAME_MISSING', title: null, url: null },
  SERIES_NOT_FOUND: { ...mockSeriesAnswerBase, status: 'SERIES_NOT_FOUND', title: null, url: null },
  AMBIGUOUS_SERIES: {
    ...mockSeriesAnswerBase,
    status: 'AMBIGUOUS_SERIES',
    title: null,
    url: null,
    options: ['Bezimienny', 'Bezimienny. Opowiadania', 'Bezimienni'],
  },
  NO_SUPPORTED_SOURCE: { ...mockSeriesAnswerBase, status: 'NO_SUPPORTED_SOURCE', url: null },
  SOURCE_UNAVAILABLE: { ...mockSeriesAnswerBase, status: 'SOURCE_UNAVAILABLE' },
  NOT_ORDERED: { ...mockSeriesAnswerBase, status: 'NOT_ORDERED' },
  NO_NEXT_VOLUME: { ...mockSeriesAnswerBase, status: 'NO_NEXT_VOLUME', lastRead: mockSeriesVolumes[0] },
};

export const mockTextSearchSeriesNext: BookTextSearchResponse = {
  intent: 'SERIES_NEXT',
  query: { ...mockTextSearchQuery, series: 'Bezimienny' },
  candidates: [],
  bestMatch: null,
  series: mockSeriesAnswerNext,
};

export const mockTextSearchSeriesAll: BookTextSearchResponse = {
  ...mockTextSearchSeriesNext,
  intent: 'SERIES_ALL',
  series: mockSeriesAnswerVolumes,
};

export const mockTextSearchSeriesAmbiguous: BookTextSearchResponse = {
  ...mockTextSearchSeriesNext,
  series: mockSeriesAnswerByStatus.AMBIGUOUS_SERIES,
};

export const mockUserBook: UserBook = {
  id: 500,
  idUser: 1,
  book: mockBook,
  idBookstore: 2,
  editionType: EditionType.BOOK,
  ownershipStatus: OwnershipStatus.HAVE,
  readingStatus: ReadingStatus.READ_NOW,
  readFrom: new Date('2026-07-02'),
  readTo: null,
  info: 'Czytam wieczorami',
};
