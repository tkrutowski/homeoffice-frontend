import moment from 'moment';
import { UtilsService } from '@/service/UtilsService';
import type { Device } from '@/features/device/devices/types';
import type { Computer, DesktopComputer } from '@/features/device/computers/types';
import { isDesktop } from '@/features/device/computers/types';

/** Ile dni przed końcem gwarancji / ubezpieczenia uznajemy, że „kończy się”. */
export const EXPIRING_DAYS = 90;

/** Pełne dni od dziś do `date` (0 = dziś, ujemne = minęło). */
export function daysUntil(date: Date | null, today = new Date()): number | null {
  if (!date) return null;
  const end = moment(date);
  return end.isValid() ? end.startOf('day').diff(moment(today).startOf('day'), 'days') : null;
}

export type WarrantyState = 'VALID' | 'ENDING' | 'EXPIRED' | 'NONE';

export function warrantyState(device: Device): WarrantyState {
  const days = daysUntil(device.warrantyEndDate);
  if (days == null) return 'NONE';
  if (days < 0) return 'EXPIRED';
  return days <= EXPIRING_DAYS ? 'ENDING' : 'VALID';
}

export interface DeviceChip {
  label: string;
  severity: 'success' | 'warn' | 'secondary' | 'info';
}

/** Etykieta urządzenia na liście: sprzedane / nieaktywne, a dla aktywnych stan gwarancji. */
export function deviceChip(device: Device): DeviceChip {
  if (device.sellDate) {
    const amount = Number(device.sellAmount) > 0 ? ` ${UtilsService.formatCurrency(device.sellAmount)}` : '';
    return { label: `Sprzedane${amount}`, severity: 'info' };
  }
  if (device.activeStatus === 'INACTIVE') return { label: 'Nieaktywne', severity: 'secondary' };

  const state = warrantyState(device);
  if (state === 'NONE') return { label: 'Bez gwarancji', severity: 'secondary' };
  if (state === 'EXPIRED') return { label: 'Po gwarancji', severity: 'secondary' };
  if (state === 'ENDING') {
    const days = daysUntil(device.warrantyEndDate)!;
    const label =
      days === 0 ? 'Gwarancja do dziś' : `Gwarancja: ${days} ${UtilsService.pluralPl(days, 'dzień', 'dni', 'dni')}`;
    return { label, severity: 'warn' };
  }
  return { label: `Gwarancja do ${moment(device.warrantyEndDate).format('MM.YYYY')}`, severity: 'success' };
}

/** Id urządzenia → komputer stacjonarny, w którym jest zamontowane. */
export function computersByDeviceId(computers: Computer[]): Map<number, Computer> {
  const map = new Map<number, Computer>();
  for (const computer of computers) {
    if (!isDesktop(computer)) continue;
    const d = computer as DesktopComputer;
    const parts = [
      d.processor,
      d.motherboard,
      d.power,
      d.keyboard,
      d.mouse,
      d.computerCase,
      d.soundCard,
      ...(d.ram ?? []),
      ...(d.disk ?? []),
      ...(d.cooling ?? []),
      ...(d.display ?? []),
      ...(d.graphicCard ?? []),
      ...(d.usb ?? []),
    ];
    for (const part of parts) if (part) map.set(part.id, computer);
  }
  return map;
}
