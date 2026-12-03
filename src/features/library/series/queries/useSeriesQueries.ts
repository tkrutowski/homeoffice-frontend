import { useQuery } from '@tanstack/vue-query';
import { computed, toValue, type MaybeRefOrGetter } from 'vue';
import { fetchSeries, fetchSeriesList, fetchSeriesNewVolumes } from '@/features/library/series/api/seriesApi';
import { libraryKeys } from '@/features/library/_shared/queryKeys';
import type { Series } from '@/features/library/series/types';
import { bindQueryArgs } from '@/config/bindQueryArgs';

export function useSeriesListQuery(enabled: MaybeRefOrGetter<boolean> = true) {
  return useQuery({
    queryKey: libraryKeys.series.list(),
    queryFn: fetchSeriesList,
    enabled: computed(() => toValue(enabled)),
  });
}

export function useSeriesQuery(seriesId: MaybeRefOrGetter<number>, enabled: MaybeRefOrGetter<boolean> = true) {
  const { queryKey, argsFor } = bindQueryArgs(
    () => libraryKeys.series.detail(toValue(seriesId)),
    () => [toValue(seriesId)] as const
  );
  return useQuery({
    queryKey,
    queryFn: ({ queryKey }) => fetchSeries(...argsFor(queryKey)),
    enabled: computed(() => toValue(enabled) && toValue(seriesId) > 0),
  });
}

/** Zapamiętane tomy cyklu spoza katalogu (wynik ostatnich sprawdzeń źródeł). */
export function useSeriesNewVolumesQuery(seriesId: MaybeRefOrGetter<number>) {
  const { queryKey, argsFor } = bindQueryArgs(
    () => libraryKeys.series.newVolumes(toValue(seriesId)),
    () => [toValue(seriesId)] as const
  );
  return useQuery({
    queryKey,
    queryFn: ({ queryKey }) => fetchSeriesNewVolumes(...argsFor(queryKey)),
    enabled: computed(() => toValue(seriesId) > 0),
  });
}

export function sortedSeries(series: Series[] | undefined): Series[] {
  return (series ?? [])
    .filter((serie: Series) => serie.id != 2)
    .sort((a: Series, b: Series) => a.title.localeCompare(b.title));
}

export function seriesWithNewBooks(series: Series[] | undefined): Series[] {
  return (series ?? [])
    .filter((serie: Series) => serie.hasNewBooks)
    .sort((a: Series, b: Series) => a.title.localeCompare(b.title));
}
