import type { Series } from '@/features/library/shelf/types';

/**
 * Backend czyta tomy cyklu tylko z lubimyczytac.pl - bez takiego adresu pytania o cykl kończą się
 * statusem NO_SUPPORTED_SOURCE, więc szybkie pytania nie mają sensu (i niepotrzebnie kosztują model AI).
 * `url` cyklu może zawierać kilka adresów rozdzielonych `;;`.
 */
export function hasSupportedSeriesSource(series: Pick<Series, 'url'> | null | undefined): boolean {
  return (series?.url ?? '').toLowerCase().includes('lubimyczytac');
}

/** Wpis „bez cyklu” w bazie (id 2, pusty tytuł) - książka formalnie ma cykl, ale nie należy do żadnego. */
const NO_SERIES_ID = 2;

/** Prawdziwy cykl (nie pusty wpis „bez cyklu”) - do pokazywania cyklu, numeru tomu i „Tomy cyklu”. */
export function isRealSeries(series: Pick<Series, 'id' | 'title'> | null | undefined): series is Series {
  return !!series && series.id !== NO_SERIES_ID && (series.title ?? '').trim().length > 0;
}
