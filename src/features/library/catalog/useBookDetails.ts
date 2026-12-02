import { computed } from 'vue';
import { useRoute, useRouter, type LocationQuery } from 'vue-router';

/**
 * Karta książki (`BookDetailsPanel`, tylko do odczytu) sterowana parametrem `?book=<id>` w adresie:
 * systemowe „wstecz” ją zamyka, link z parametrem otwiera ją od razu. Panel jest zamontowany raz,
 * w `TheMenuLibrary` - każdy widok Library otwiera go przez `openBookDetails(id)`.
 */
export const BOOK_DETAILS_QUERY_KEY = 'book';

function firstValue(value: LocationQuery[string]): string | null {
  const first = Array.isArray(value) ? value[0] : value;
  return first ?? null;
}

export function useBookDetails() {
  const route = useRoute();
  const router = useRouter();

  const bookId = computed<number | null>(() => {
    const id = Number(firstValue(route.query[BOOK_DETAILS_QUERY_KEY]));
    return Number.isInteger(id) && id > 0 ? id : null;
  });

  function queryWithoutBook(): LocationQuery {
    const query = { ...route.query };
    delete query[BOOK_DETAILS_QUERY_KEY];
    return query;
  }

  /** Otwarcie z listy dodaje wpis historii; przejście do innej książki z otwartej karty go podmienia. */
  function openBookDetails(id: number) {
    const query = { ...route.query, [BOOK_DETAILS_QUERY_KEY]: String(id) };
    if (bookId.value !== null) {
      void router.replace({ query });
      return;
    }
    void router.push({ query });
  }

  /**
   * Gdy poprzedni wpis historii to ta sama strona bez karty (otwarcie przez `openBookDetails`) - `back()`,
   * żeby nie zostawiać wpisu; po wejściu z linku / odświeżeniu - `replace()`, żeby nie opuścić strony.
   */
  function closeBookDetails() {
    if (bookId.value === null) return;
    const withoutBook = router.resolve({ query: queryWithoutBook() }).fullPath;
    const back = (window.history.state as { back?: unknown } | null)?.back;
    if (back === withoutBook) router.back();
    else void router.replace({ query: queryWithoutBook() });
  }

  /** Przed przejściem do innej strony (formularz): zdejmij parametr bez `back`, żeby `returnTo` był czysty. */
  async function closeForNavigation(): Promise<string> {
    if (bookId.value !== null) await router.replace({ query: queryWithoutBook() });
    return route.fullPath;
  }

  return { bookId, openBookDetails, closeBookDetails, closeForNavigation };
}
