import { useRoute, useRouter } from 'vue-router';
import { bookImportLocation } from '@/features/library/catalog/bookImportRoute';
import type { BookShelfHints } from '@/features/library/catalog/types';

/**
 * Import z wyników wyszukiwania zdaniem poza formularzem książki (cykle, półka, tablica, katalog): przejście
 * do „Nowej książki” z `returnTo` = bieżąca strona, więc „Wróć” i zapis wracają tutaj zamiast na listę książek.
 * Książki, które już są w katalogu, otwierają kartę książki (`useBookDetails`), nie formularz.
 */
export function useBookSearchNavigation() {
  const router = useRouter();
  const route = useRoute();

  function importBook(url: string, hints: BookShelfHints) {
    void router.push(bookImportLocation(url, hints, route.fullPath));
  }

  return { importBook };
}
