import { computed, ref } from 'vue';
import { useToast } from 'primevue/usetoast';
import type { AxiosError } from 'axios';
import { useSearchBookByTextMutation } from '@/features/library/catalog/queries/useBooksMutations';
import { BOOK_SEARCH_MAX_LENGTH } from '@/features/library/catalog/bookSearchMessages';
import type { BookShelfHints, BookTextSearchResponse } from '@/features/library/catalog/types';
import { UtilsService } from '@/service/UtilsService';

export interface UseBookTextSearchOptions {
  /** Dodatkowa blokada wysyłki (np. trwa import po URL w formularzu książki). */
  blocked?: () => boolean;
}

/**
 * Stan i wysyłka wyszukiwania zdaniem - wspólne dla każdego miejsca, w którym osadzono
 * `BookTextSearchPanel`. Każde wywołanie kosztuje model AI: tylko na wyraźną akcję użytkownika,
 * bez równoległych żądań.
 */
export function useBookTextSearch(options: UseBookTextSearchOptions = {}) {
  const toast = useToast();
  const { mutateAsync, isPending: loading } = useSearchBookByTextMutation();

  /** Tekst w polu panelu (v-model:text). */
  const text = ref<string>('');
  /** Ostatnia odpowiedź backendu; null = jeszcze nie szukano. */
  const response = ref<BookTextSearchResponse | null>(null);

  /** Podpowiedzi półki z ostatniego zapytania - wartości domyślne nowej pozycji na półce. */
  const shelfHints = computed<BookShelfHints>(() => ({
    editionType: response.value?.query.editionType ?? null,
    ownershipStatus: response.value?.query.ownershipStatus ?? null,
  }));

  async function search(sentence: string): Promise<void> {
    const query = sentence.trim();
    if (query.length === 0 || query.length > BOOK_SEARCH_MAX_LENGTH) return;
    if (loading.value || options.blocked?.()) return;
    try {
      response.value = await mutateAsync(query);
    } catch (reason) {
      const axiosError = reason as AxiosError;
      if (axiosError.response?.status === 503) {
        toast.add({
          severity: 'warn',
          summary: 'Asystent AI',
          detail: 'Asystent AI jest chwilowo niedostępny. Spróbuj za chwilę albo użyj importu z adresu URL.',
          life: 6000,
        });
      } else {
        toast.add({
          severity: 'error',
          summary: 'Błąd',
          detail: UtilsService.getApiErrorMessage(reason, 'Błąd podczas wyszukiwania książki...'),
          life: 5000,
        });
      }
    }
  }

  /** Gotowe zdanie z przycisku (np. „Następny tom” przy cyklu): wpisuje je do pola i wysyła. */
  function ask(sentence: string): Promise<void> {
    text.value = sentence;
    return search(sentence);
  }

  function reset() {
    text.value = '';
    response.value = null;
  }

  return { text, response, loading, shelfHints, search, ask, reset };
}
