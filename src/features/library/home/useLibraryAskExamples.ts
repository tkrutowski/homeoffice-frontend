import { computed, toValue, type MaybeRefOrGetter } from 'vue';
import { buildHomeExamples } from '@/features/library/catalog/bookSearchMessages';
import { hasSupportedSeriesSource } from '@/features/library/series/seriesSource';
import type { Series } from '@/features/library/series/types';
import type { UserBook } from '@/features/library/shelf/types';

/**
 * Przykłady „Zapytaj bibliotekę” z kontekstu użytkownika (strona główna, okno z menu).
 * Tylko cykle z adresem lubimyczytac.pl - inne i tak skończą się NO_SUPPORTED_SOURCE.
 */
export function useLibraryAskExamples(
  readingNow: MaybeRefOrGetter<UserBook[]>,
  seriesWithNewBooks: MaybeRefOrGetter<Series[]>
) {
  return computed(() => {
    const readingSeries = toValue(readingNow)
      .map(userbook => userbook.book?.series)
      .filter((series): series is Series => !!series && hasSupportedSeriesSource(series))
      .map(series => series.title);
    const newBooksSeries = toValue(seriesWithNewBooks)
      .filter(series => hasSupportedSeriesSource(series))
      .map(series => series.title);
    return buildHomeExamples(readingSeries, newBooksSeries);
  });
}
