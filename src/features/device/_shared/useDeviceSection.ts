import { computed } from 'vue';
import { useRoute, type RouteLocationRaw } from 'vue-router';
import { useAuthorizationStore } from '@/stores/authorization';

/**
 * Sekcje Urządzeń - wspólne dla paska w przeglądarce (`TheMenuDevice`) i dolnej nawigacji (`DeviceBottomNav`).
 */
export type DeviceSection = 'dashboard' | 'devices' | 'computers';

type AuthStore = ReturnType<typeof useAuthorizationStore>;

export interface DeviceSectionLink {
  section: DeviceSection;
  label: string;
  icon: string;
  to: RouteLocationRaw;
  /** Uprawnienie do sekcji - bez niego link jest ukryty. */
  can: (auth: AuthStore) => boolean;
}

export const DEVICE_SECTION_LINKS: DeviceSectionLink[] = [
  {
    section: 'dashboard',
    label: 'Tablica',
    icon: 'pi-th-large',
    to: { name: 'DevicesHome' },
    can: a => a.hasAccessDevice,
  },
  {
    section: 'devices',
    label: 'Urządzenia',
    icon: 'pi-mobile',
    to: { name: 'Devices' },
    can: a => a.hasAccessDevice,
  },
  {
    section: 'computers',
    label: 'Komputery',
    icon: 'pi-desktop',
    to: { name: 'Computers' },
    can: a => a.hasAccessComputer,
  },
];

/** Linki sekcji, do których zalogowany ma uprawnienia. */
export function useDeviceSectionLinks() {
  const authorizationStore = useAuthorizationStore();
  return computed(() => DEVICE_SECTION_LINKS.filter(link => link.can(authorizationStore)));
}

export function useDeviceSection() {
  const route = useRoute();
  return computed<DeviceSection | null>(() => {
    if (route.path.startsWith('/homedevice')) return 'dashboard';
    if (route.path.startsWith('/devices/device') || route.path.startsWith('/devices/all')) return 'devices';
    if (route.path.startsWith('/devices/computer')) return 'computers';
    return null;
  });
}
