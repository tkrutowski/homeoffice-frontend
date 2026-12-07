import { computed, ref, watch, type Ref } from 'vue';
import type { Device } from '@/features/device/devices/types';
import type { ActiveStatus } from '@/types/ActiveStatus';
import { warrantyState, type WarrantyState } from '@/features/device/devices/deviceStatus';

/**
 * Stan filtrów spisu urządzeń. Trzymany na poziomie modułu - przetrwa przejście do formularza i powrót.
 * Filtrowanie i sortowanie w przeglądarce (`GET /devices` zwraca całą listę).
 */
export type DevicesSortKey = 'newest' | 'oldest' | 'name' | 'name-desc' | 'price-desc' | 'price' | 'warranty';
export type DevicesView = 'grid' | 'rows';

export const DEVICES_SORT_OPTIONS: { value: DevicesSortKey; label: string }[] = [
  { value: 'newest', label: 'Najnowsze zakupy' },
  { value: 'oldest', label: 'Najstarsze zakupy' },
  { value: 'name', label: 'Nazwa A–Z' },
  { value: 'name-desc', label: 'Nazwa Z–A' },
  { value: 'price-desc', label: 'Cena: od najdroższych' },
  { value: 'price', label: 'Cena: od najtańszych' },
  { value: 'warranty', label: 'Koniec gwarancji' },
];

export const WARRANTY_OPTIONS: { value: WarrantyState; label: string }[] = [
  { value: 'VALID', label: 'Ważna' },
  { value: 'ENDING', label: 'Kończy się (90 dni)' },
  { value: 'EXPIRED', label: 'Po gwarancji' },
  { value: 'NONE', label: 'Bez gwarancji' },
];

export const DEVICES_PAGE_SIZE = 24;

const search = ref('');
const status = ref<ActiveStatus>((localStorage.getItem('selectedFilterDevices') as ActiveStatus | null) ?? 'ACTIVE');
const types = ref<string[]>([]);
const firms = ref<string[]>([]);
const warranty = ref<WarrantyState | null>(null);
const year = ref<number | null>(null);
const sortKey = ref<DevicesSortKey>('newest');
const view = ref<DevicesView>(localStorage.getItem('devicesView') === 'rows' ? 'rows' : 'grid');
const page = ref(0);

watch(status, value => localStorage.setItem('selectedFilterDevices', value));
watch(view, value => localStorage.setItem('devicesView', value));
// Inne filtry = inna lista: wracamy na pierwszą stronę.
watch([search, status, types, firms, warranty, year, sortKey], () => (page.value = 0), { deep: true });

const time = (date: Date | null, fallback: number) => (date ? new Date(date).getTime() : fallback);

const COMPARATORS: Record<DevicesSortKey, (a: Device, b: Device) => number> = {
  newest: (a, b) => time(b.purchaseDate, 0) - time(a.purchaseDate, 0),
  oldest: (a, b) => time(a.purchaseDate, Infinity) - time(b.purchaseDate, Infinity) || 0,
  name: (a, b) => a.name.localeCompare(b.name, 'pl'),
  'name-desc': (a, b) => b.name.localeCompare(a.name, 'pl'),
  'price-desc': (a, b) => (Number(b.purchaseAmount) || 0) - (Number(a.purchaseAmount) || 0),
  price: (a, b) => (Number(a.purchaseAmount) || 0) - (Number(b.purchaseAmount) || 0),
  // Najbliższy koniec na górze; minione i brak gwarancji na dole.
  warranty: (a, b) => {
    const rank = (d: Device) => {
      const state = warrantyState(d);
      return state === 'VALID' || state === 'ENDING' ? 0 : state === 'EXPIRED' ? 1 : 2;
    };
    return rank(a) - rank(b) || time(a.warrantyEndDate, 0) - time(b.warrantyEndDate, 0);
  },
};

function matchesSearch(device: Device, phrase: string): boolean {
  const details = device.details instanceof Map ? [...device.details.entries()].flat() : [];
  return [device.name, device.firm?.name, device.deviceType?.name, device.otherInfo, ...details]
    .join(' ')
    .toLocaleLowerCase('pl')
    .includes(phrase);
}

function clearFilters() {
  search.value = '';
  types.value = [];
  firms.value = [];
  warranty.value = null;
  year.value = null;
}

export function useDevicesCatalog(devices: Ref<Device[]>) {
  const filtered = computed(() => {
    const phrase = search.value.trim().toLocaleLowerCase('pl');
    return devices.value
      .filter(
        d =>
          (status.value === 'ALL' || d.activeStatus === status.value) &&
          (!types.value.length || types.value.includes(d.deviceType?.name ?? '')) &&
          (!firms.value.length || firms.value.includes(d.firm?.name ?? '')) &&
          (!warranty.value || warrantyState(d) === warranty.value) &&
          (year.value == null || (d.purchaseDate != null && new Date(d.purchaseDate).getFullYear() === year.value)) &&
          (!phrase || matchesSearch(d, phrase))
      )
      .sort(COMPARATORS[sortKey.value]);
  });

  const unique = (values: (string | undefined)[]) =>
    [...new Set(values.filter((v): v is string => !!v))].sort((a, b) => a.localeCompare(b, 'pl'));

  const typeOptions = computed(() => unique(devices.value.map(d => d.deviceType?.name)));
  const firmOptions = computed(() => unique(devices.value.map(d => d.firm?.name)));
  const yearOptions = computed(() =>
    [...new Set(devices.value.flatMap(d => (d.purchaseDate ? [new Date(d.purchaseDate).getFullYear()] : [])))].sort(
      (a, b) => b - a
    )
  );

  const filteredValue = computed(() => filtered.value.reduce((sum, d) => sum + (Number(d.purchaseAmount) || 0), 0));
  /** Liczba na przycisku filtrów na telefonie - bez wyszukiwania i statusu, które widać na stronie. */
  const filterCount = computed(
    () => types.value.length + firms.value.length + (warranty.value ? 1 : 0) + (year.value != null ? 1 : 0)
  );

  return {
    search,
    status,
    types,
    firms,
    warranty,
    year,
    sortKey,
    view,
    page,
    filtered,
    filteredValue,
    filterCount,
    typeOptions,
    firmOptions,
    yearOptions,
    clearFilters,
  };
}
