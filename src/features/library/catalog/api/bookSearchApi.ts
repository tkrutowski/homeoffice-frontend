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

/**
 * Wyszukiwanie po zdjęciu okładki - odpowiedź ma ten sam kształt co `/search/text` (zawsze FIND_BOOK).
 * `400` pusty plik, `413` > 5 MB, `415` nieobsługiwany format, `503` AI niedostępne / nieudana analiza.
 *
 * Nagłówek `multipart/form-data` jest potrzebny tylko po to, żeby nadpisać domyślne `application/json`
 * z `http-common` (przy nim axios zamieniłby `FormData` na JSON). W przeglądarce axios i tak go usuwa,
 * a przeglądarka dokłada własny z `boundary`.
 */
export async function searchBookByImage(image: Blob): Promise<BookTextSearchResponse> {
  const formData = new FormData();
  formData.append('image', image, 'cover.jpg');
  const response = await httpCommon.post<BookTextSearchResponse>(`/v1/library/book/search/image`, formData, {
    timeout: SEARCH_TIMEOUT_MS,
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return response.data;
}
