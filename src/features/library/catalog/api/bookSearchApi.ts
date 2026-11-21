import httpCommon from '@/config/http-common';
import type { BookTextSearchResponse } from '@/features/library/catalog/types';

/** Backend woła model AI, więc odpowiedź bywa wolna. */
const SEARCH_TIMEOUT_MS = 90_000;

/**
 * Wyszukiwanie zdaniem w języku naturalnym. Jedyny punkt wejścia do asystenta AI.
 * `400` (pusty / za długi tekst) przychodzi bez ciała, `503` = model AI niedostępny.
 */
export async function searchBookByText(text: string): Promise<BookTextSearchResponse> {
  const response = await httpCommon.post<BookTextSearchResponse>(
    `/v1/library/book/search/text`,
    { text },
    { timeout: SEARCH_TIMEOUT_MS }
  );
  return response.data;
}
