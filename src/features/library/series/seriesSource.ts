import type { Series } from '@/features/library/shelf/types';

/**
 * Backend czyta tomy cyklu tylko z lubimyczytac.pl - bez takiego adresu pytania o cykl kończą się
 * statusem NO_SUPPORTED_SOURCE, więc szybkie pytania nie mają sensu (i niepotrzebnie kosztują model AI).
 * `url` cyklu może zawierać kilka adresów rozdzielonych `;;`.
 */
export function hasSupportedSeriesSource(series: Pick<Series, 'url'> | null | undefined): boolean {
  return (series?.url ?? '').toLowerCase().includes('lubimyczytac');
}
