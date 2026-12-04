import { useQuery } from '@tanstack/vue-query';
import { computed, toValue, type MaybeRefOrGetter } from 'vue';
import { fetchDevice, fetchDevices, fetchDeviceTypes } from '@/features/device/devices/api/devicesApi';
import { deviceKeys } from '@/features/device/_shared/queryKeys';
import { bindQueryArgs } from '@/config/bindQueryArgs';

export function useDevicesListQuery(enabled: MaybeRefOrGetter<boolean> = true) {
  return useQuery({
    queryKey: deviceKeys.devices.list(),
    queryFn: fetchDevices,
    enabled: computed(() => toValue(enabled)),
  });
}

export function useDeviceQuery(deviceId: MaybeRefOrGetter<number>, enabled: MaybeRefOrGetter<boolean> = true) {
  const { queryKey, argsFor } = bindQueryArgs(
    () => deviceKeys.devices.detail(toValue(deviceId)),
    () => [toValue(deviceId)] as const
  );
  return useQuery({
    queryKey,
    queryFn: ({ queryKey }) => fetchDevice(...argsFor(queryKey)),
    enabled: computed(() => toValue(enabled) && toValue(deviceId) > 0),
  });
}

export function useDeviceTypesQuery() {
  return useQuery({
    queryKey: deviceKeys.devices.types(),
    queryFn: fetchDeviceTypes,
  });
}
