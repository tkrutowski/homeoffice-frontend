import type { LocationQuery, RouteLocationRaw } from 'vue-router';
import type { BookShelfHints } from '@/features/library/catalog/types';

/**
 * Import książki spoza formularza (np. tom cyklu znaleziony w widoku cykli): przejście do „Nowej książki”
 * z adresem w query. `BookView` sam uruchamia wtedy import po URL - z całą kolejką okien
 * (autor, cykl) i propozycją dodania na półkę.
 */
const QUERY_URL = 'importUrl';
const QUERY_EDITION = 'editionType';
const QUERY_OWNERSHIP = 'ownershipStatus';

const EDITION_TYPES: readonly NonNullable<BookShelfHints['editionType']>[] = ['BOOK', 'EBOOK', 'AUDIOBOOK'];
const OWNERSHIP_STATUSES: readonly NonNullable<BookShelfHints['ownershipStatus']>[] = ['HAVE', 'WANT', 'READ_ONLY'];

export interface BookImportRequest {
  url: string;
  hints: BookShelfHints;
}

export function bookImportLocation(url: string, hints: BookShelfHints): RouteLocationRaw {
  const query: Record<string, string> = { [QUERY_URL]: url };
  if (hints.editionType) query[QUERY_EDITION] = hints.editionType;
  if (hints.ownershipStatus) query[QUERY_OWNERSHIP] = hints.ownershipStatus;
  return { name: 'Book', params: { isEdit: 'false', bookId: 0 }, query };
}

function firstValue(value: LocationQuery[string] | undefined): string | null {
  const first = Array.isArray(value) ? value[0] : value;
  return typeof first === 'string' && first.length > 0 ? first : null;
}

function pick<T extends string>(allowed: readonly T[], value: string | null): T | null {
  return value !== null && (allowed as readonly string[]).includes(value) ? (value as T) : null;
}

/** Odczyt żądania importu z query; nieznane wartości podpowiedzi są pomijane. */
export function readBookImportQuery(query: LocationQuery): BookImportRequest | null {
  const url = firstValue(query[QUERY_URL]);
  if (!url) return null;
  return {
    url,
    hints: {
      editionType: pick(EDITION_TYPES, firstValue(query[QUERY_EDITION])),
      ownershipStatus: pick(OWNERSHIP_STATUSES, firstValue(query[QUERY_OWNERSHIP])),
    },
  };
}
