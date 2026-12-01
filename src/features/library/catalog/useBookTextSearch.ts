import { computed, onScopeDispose, ref } from 'vue';
import { useToast } from 'primevue/usetoast';
import type { AxiosError } from 'axios';
import {
  useSearchBookByImageMutation,
  useSearchBookByTextMutation,
} from '@/features/library/catalog/queries/useBooksMutations';
import { BOOK_SEARCH_MAX_LENGTH } from '@/features/library/catalog/bookSearchMessages';
import { CoverImageError, prepareCoverImage } from '@/features/library/catalog/coverImage';
import type { BookShelfHints, BookTextSearchResponse } from '@/features/library/catalog/types';
import { UtilsService } from '@/service/UtilsService';

export interface UseBookTextSearchOptions {
  /** Dodatkowa blokada wysyłki (np. trwa import po URL w formularzu książki). */
  blocked?: () => boolean;
}

/** Stan wyszukiwania po zdjęciu okładki przekazywany do `BookTextSearchPanel` (prop `image`). */
export interface BookImageSearchState {
  /** Miniatura ostatnio wybranego zdjęcia (object URL) albo null. */
  previewUrl: string | null;
  /** Trwa przygotowanie / analiza zdjęcia. */
  loading: boolean;
  /** Ostatnia odpowiedź pochodzi ze zdjęcia (a nie z tekstu). */
  responseFromImage: boolean;
}

/** Komunikaty błędów `/search/image` (ciało dla 400/413/415 bywa puste). */
const IMAGE_ERROR_MESSAGES: Record<number, string> = {
  400: 'Wybierz zdjęcie.',
  413: 'Zdjęcie jest za duże.',
  415: 'Nieobsługiwany format zdjęcia.',
  503: 'Nie udało się przeanalizować zdjęcia, spróbuj ponownie.',
};

/**
 * Stan i wysyłka wyszukiwania zdaniem albo zdjęciem okładki - wspólne dla każdego miejsca, w którym
 * osadzono `BookTextSearchPanel`. Każde wywołanie kosztuje model AI: tylko na wyraźną akcję użytkownika,
 * bez równoległych żądań.
 */
export function useBookTextSearch(options: UseBookTextSearchOptions = {}) {
  const toast = useToast();
  const { mutateAsync, isPending: textLoading } = useSearchBookByTextMutation();
  const { mutateAsync: mutateImageAsync, isPending: imageRequestPending } = useSearchBookByImageMutation();

  /** Tekst w polu panelu (v-model:text). */
  const text = ref<string>('');
  /** Ostatnia odpowiedź backendu; null = jeszcze nie szukano. */
  const response = ref<BookTextSearchResponse | null>(null);
  const responseFromImage = ref(false);

  /** Przygotowanie zdjęcia (dekodowanie + zmniejszenie) przed wysłaniem. */
  const preparingImage = ref(false);
  const imagePreviewUrl = ref<string | null>(null);
  const imageLoading = computed(() => preparingImage.value || imageRequestPending.value);
  const loading = computed(() => textLoading.value || imageLoading.value);

  const image = computed<BookImageSearchState>(() => ({
    previewUrl: imagePreviewUrl.value,
    loading: imageLoading.value,
    responseFromImage: responseFromImage.value,
  }));

  /** Podpowiedzi półki z ostatniego zapytania - wartości domyślne nowej pozycji na półce. */
  const shelfHints = computed<BookShelfHints>(() => ({
    editionType: response.value?.query.editionType ?? null,
    ownershipStatus: response.value?.query.ownershipStatus ?? null,
  }));

  function setPreview(file: File | null) {
    if (imagePreviewUrl.value) URL.revokeObjectURL(imagePreviewUrl.value);
    imagePreviewUrl.value = file ? URL.createObjectURL(file) : null;
  }

  onScopeDispose(() => setPreview(null));

  async function search(sentence: string): Promise<void> {
    const query = sentence.trim();
    if (query.length === 0 || query.length > BOOK_SEARCH_MAX_LENGTH) return;
    if (loading.value || options.blocked?.()) return;
    try {
      response.value = await mutateAsync(query);
      responseFromImage.value = false;
      setPreview(null);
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

  /** Zdjęcie okładki: zmniejszenie i JPEG w przeglądarce, potem jedno żądanie do AI. */
  async function searchImage(file: File): Promise<void> {
    if (loading.value || options.blocked?.()) return;
    setPreview(file);
    preparingImage.value = true;
    let blob: Blob;
    try {
      blob = await prepareCoverImage(file);
    } catch (reason) {
      toast.add({
        severity: 'warn',
        summary: 'Zdjęcie okładki',
        detail: reason instanceof CoverImageError ? reason.message : 'Nieobsługiwany format zdjęcia.',
        life: 5000,
      });
      return;
    } finally {
      preparingImage.value = false;
    }
    try {
      response.value = await mutateImageAsync(blob);
      responseFromImage.value = true;
    } catch (reason) {
      const status = (reason as AxiosError).response?.status;
      const known = status !== undefined ? IMAGE_ERROR_MESSAGES[status] : undefined;
      toast.add({
        severity: status === 503 ? 'warn' : 'error',
        summary: 'Zdjęcie okładki',
        detail: known ?? UtilsService.getApiErrorMessage(reason, 'Błąd podczas wyszukiwania książki po zdjęciu...'),
        life: 6000,
      });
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
    responseFromImage.value = false;
    setPreview(null);
  }

  return { text, response, loading, image, shelfHints, search, searchImage, ask, reset };
}
