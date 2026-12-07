import type { RouteLocationRaw } from 'vue-router';
import type { useAuthorizationStore } from '@/stores/authorization';

type AuthStore = ReturnType<typeof useAuthorizationStore>;

export interface DeviceNewItem {
  label: string;
  icon: string;
  to: RouteLocationRaw;
  can: (auth: AuthStore) => boolean;
}

/** Pozycje „Dodaj” - menu przy pasku sekcji (od md) i arkusz „Więcej” (telefon). */
export const DEVICE_NEW_ITEMS: DeviceNewItem[] = [
  {
    label: 'Urządzenie',
    icon: 'pi-mobile',
    to: { name: 'Device', params: { isEdit: 'false', deviceId: 0 } },
    can: a => a.hasAccessDevice,
  },
  {
    label: 'Komputer',
    icon: 'pi-desktop',
    to: { name: 'Computers', query: { new: '1' } },
    can: a => a.hasAccessComputer,
  },
];
