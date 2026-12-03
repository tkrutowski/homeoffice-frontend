import { useMutation, useQueryClient } from '@tanstack/vue-query';
import {
  checkSeriesNewVolumes,
  createSeries,
  deleteSeries,
  dismissSeriesNewVolume,
  updateSeries,
} from '@/features/library/series/api/seriesApi';
import { libraryKeys } from '@/features/library/_shared/queryKeys';
import type { Series } from '@/features/library/series/types';

export function useCreateSeriesMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (series: Series) => createSeries(series),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: libraryKeys.series.all() });
    },
  });
}

export function useUpdateSeriesMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (series: Series) => updateSeries(series),
    onSuccess: series => {
      void queryClient.invalidateQueries({ queryKey: libraryKeys.series.all() });
      void queryClient.invalidateQueries({ queryKey: libraryKeys.series.detail(series.id) });
    },
  });
}

export function useDeleteSeriesMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (seriesId: number) => deleteSeries(seriesId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: libraryKeys.series.all() });
      void queryClient.invalidateQueries({ queryKey: libraryKeys.books.all() });
    },
  });
}

/** Sprawdzenie źródeł cyklu: zapisuje nowe tomy, datę sprawdzenia i znacznik „nowe” (lista cykli). */
export function useCheckSeriesNewVolumesMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ seriesId, url }: { seriesId: number; url?: string | null }) => checkSeriesNewVolumes(seriesId, url),
    onSuccess: (volumes, { seriesId }) => {
      queryClient.setQueryData(libraryKeys.series.newVolumes(seriesId), volumes);
      void queryClient.invalidateQueries({ queryKey: libraryKeys.series.list() });
      void queryClient.invalidateQueries({ queryKey: libraryKeys.series.detail(seriesId) });
    },
  });
}

/** „Ukryj” nowy tom (np. inne wydanie) - przestaje liczyć się do znacznika „nowe”. */
export function useDismissSeriesNewVolumeMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ seriesId, volumeId }: { seriesId: number; volumeId: number }) =>
      dismissSeriesNewVolume(seriesId, volumeId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: libraryKeys.series.all() });
    },
  });
}
