import { COMPONENT_TYPES } from '@/features/device/computers/componentTypes';
import type { ComponentType } from '@/features/device/computers/types';
import type { Device, DeviceType } from '@/features/device/devices/types';

const ORDER: ComponentType['column'][] = [
  'processor',
  'motherboard',
  'ram',
  'disk',
  'graphicCard',
  'power',
  'cooling',
  'computerCase',
  'display',
  'keyboard',
  'mouse',
  'soundCard',
  'usb',
];

/** Lista pola „Podzespół” - te same nazwy co sloty komputera. */
export const COMPONENT_OPTIONS = ORDER.map(column => {
  const slot = COMPONENT_TYPES.find(t => t.column === column)!;
  return { value: slot.name, label: slot.viewName };
});

export const hasComponentField = (type: DeviceType | null): boolean => !!type?.name?.toLowerCase().includes('desktop');

export const componentLabel = (device: Device): string =>
  COMPONENT_OPTIONS.find(o => o.value === device.componentType)?.label ?? '';

/** „Komputer - desktop · Chłodzenie” */
export const deviceTypeLabel = (device: Device): string =>
  [device.deviceType?.name, componentLabel(device)].filter(Boolean).join(' · ');
