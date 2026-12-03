import httpCommon from '@/config/http-common';
import type { Series, SeriesNewVolume } from '@/features/library/series/types';

export async function fetchSeriesList(): Promise<Series[]> {
  const response = await httpCommon.get(`/v1/library/series`);
  return response.data ?? [];
}

export async function fetchSeries(id: number): Promise<Series | null> {
  const response = await httpCommon.get(`/v1/library/series/${id}`);
  return response.data ?? null;
}

export async function createSeries(series: Series): Promise<Series> {
  const response = await httpCommon.post(`/v1/library/series`, series);
  return response.data;
}

export async function updateSeries(series: Series): Promise<Series> {
  const response = await httpCommon.put(`/v1/library/series`, series);
  return response.data;
}

export async function deleteSeries(seriesId: number): Promise<void> {
  await httpCommon.delete(`/v1/library/series/${seriesId}`);
}

export async function fetchSeriesNewVolumes(seriesId: number): Promise<SeriesNewVolume[]> {
  const response = await httpCommon.get(`/v1/library/series/${seriesId}/new-volumes`);
  return response.data ?? [];
}

/** Sprawdza źródło `url` albo (bez `url`) wszystkie obsługiwane źródła cyklu - może trwać kilkadziesiąt sekund. */
export async function checkSeriesNewVolumes(seriesId: number, url?: string | null): Promise<SeriesNewVolume[]> {
  const response = await httpCommon.post(`/v1/library/series/${seriesId}/new-volumes/check`, null, {
    params: url ? { url } : {},
  });
  return response.data ?? [];
}

export async function dismissSeriesNewVolume(seriesId: number, volumeId: number): Promise<void> {
  await httpCommon.delete(`/v1/library/series/${seriesId}/new-volumes/${volumeId}`);
}
