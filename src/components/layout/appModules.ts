import type { RouteLocationRaw } from 'vue-router';
import type { useAuthorizationStore } from '@/stores/authorization';

export type AppModuleKey = 'finance' | 'library' | 'device';

export interface AppModuleLink {
  key: AppModuleKey;
  label: string;
  icon: string;
  /** Strona główna modułu. */
  to: RouteLocationRaw;
  /** Czy ścieżka należy do modułu (podświetlenie w nagłówku). */
  matches: (path: string) => boolean;
  hasAccess: (authStore: ReturnType<typeof useAuthorizationStore>) => boolean;
}

/** Moduły w `TheHeader` (od lg) - przejście między modułami bez strony głównej. */
export const APP_MODULES: AppModuleLink[] = [
  {
    key: 'finance',
    label: 'Finanse',
    icon: 'pi-wallet',
    to: { name: 'FinanceHome' },
    // `/home` to tablica Finance; `/finances/...` to formularze (stara pisownia ścieżek).
    matches: path => path === '/home' || path.startsWith('/finance'),
    hasAccess: authStore => authStore.hasAccessFinance,
  },
  {
    key: 'library',
    label: 'Biblioteka',
    icon: 'pi-book',
    to: { name: 'LibraryHome' },
    matches: path => path.startsWith('/homelib') || path.startsWith('/library'),
    hasAccess: authStore => authStore.hasAccessLibrary,
  },
  {
    key: 'device',
    label: 'Urządzenia',
    icon: 'pi-desktop',
    to: { name: 'DevicesHome' },
    matches: path => path.startsWith('/homedevice') || path.startsWith('/devices'),
    hasAccess: authStore => authStore.hasAccessDevice,
  },
];
