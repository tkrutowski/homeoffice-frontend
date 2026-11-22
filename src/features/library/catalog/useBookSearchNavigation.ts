import { useRoute, useRouter } from 'vue-router';
import { bookEditLocation, bookImportLocation } from '@/features/library/catalog/bookImportRoute';
import type { BookShelfHints } from '@/features/library/catalog/types';

/**
 * Akcje z wyników wyszukiwania zdaniem poza formularzem książki (widok cykli, półka, strona główna):
 * import przenosi do „Nowej książki”, otwarcie - do edycji. Oba z `returnTo` = bieżąca strona,
 * więc „Wróć” i zapis w formularzu wracają tutaj zamiast na listę książek.
 */
export function useBookSearchNavigation() {
  const router = useRouter();
  const route = useRoute();

  function importBook(url: string, hints: BookShelfHints) {
    void router.push(bookImportLocation(url, hints, route.fullPath));
  }

  function openBook(bookId: number) {
    void router.push(bookEditLocation(bookId, route.fullPath));
  }

  return { importBook, openBook };
}
