import { computed } from 'vue';
import { useRoute, useRouter, type LocationQuery } from 'vue-router';

/**
 * Karta urządzenia (`DeviceDetailsPanel`) sterowana parametrem `?device=<id>`: systemowe „wstecz” ją zamyka.
 * Panel jest zamontowany raz, w `TheMenuDevice`.
 */
export const DEVICE_DETAILS_QUERY_KEY = 'device';

export function useDeviceDetails() {
  const route = useRoute();
  const router = useRouter();

  const deviceId = computed<number | null>(() => {
    const id = Number(route.query[DEVICE_DETAILS_QUERY_KEY]);
    return Number.isInteger(id) && id > 0 ? id : null;
  });

  function queryWithoutDevice(): LocationQuery {
    const query = { ...route.query };
    delete query[DEVICE_DETAILS_QUERY_KEY];
    return query;
  }

  function openDeviceDetails(id: number) {
    const query = { ...route.query, [DEVICE_DETAILS_QUERY_KEY]: String(id) };
    if (deviceId.value !== null) void router.replace({ query });
    else void router.push({ query });
  }

  /** `back()`, gdy poprzedni wpis to ta sama strona bez karty; po wejściu z linku - `replace()`. */
  function closeDeviceDetails() {
    if (deviceId.value === null) return;
    const without = router.resolve({ query: queryWithoutDevice() }).fullPath;
    const back = (window.history.state as { back?: unknown } | null)?.back;
    if (back === without) router.back();
    else void router.replace({ query: queryWithoutDevice() });
  }

  /** Przed przejściem do formularza: zdejmij parametr, żeby „wstecz” nie otwierało karty ponownie. */
  async function closeForNavigation() {
    if (deviceId.value !== null) await router.replace({ query: queryWithoutDevice() });
  }

  return { deviceId, openDeviceDetails, closeDeviceDetails, closeForNavigation };
}
