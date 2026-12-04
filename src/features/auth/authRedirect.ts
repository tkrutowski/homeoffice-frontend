import type { LocationQuery } from 'vue-router';

/**
 * Adres powrotu po zalogowaniu z `?redirect=` (dopisuje go strażnik routera przy przekierowaniu na logowanie).
 * Tylko ścieżki w aplikacji (`/…`, nie `//host`) - inaczej strona główna.
 */
export function readRedirect(query: LocationQuery): string {
  const value = query.redirect;
  return typeof value === 'string' && value.startsWith('/') && !value.startsWith('//') ? value : '/';
}
