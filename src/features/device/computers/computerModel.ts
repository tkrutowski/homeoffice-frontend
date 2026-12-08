import type { RouteLocationRaw } from 'vue-router';
import { isDesktop, isLaptop, type ComponentType, type Computer, type DesktopComputer } from './types';
import { COMPONENT_TYPES } from './componentTypes';
import type { Device } from '@/features/device/devices/types';
import { UtilsService } from '@/service/UtilsService';

type Slot = ComponentType['column'];

export const slotByColumn = new Map(COMPONENT_TYPES.map(t => [t.column, t]));

export const SLOT_GROUPS: { label: string; slots: Slot[] }[] = [
  { label: 'Podstawa', slots: ['processor', 'motherboard', 'cooling', 'power', 'computerCase'] },
  { label: 'Pamięć, dyski i grafika', slots: ['ram', 'graphicCard', 'disk'] },
  { label: 'Peryferia', slots: ['display', 'keyboard', 'mouse', 'soundCard', 'usb'] },
];

/** Bez nich komputer jest niekompletny (te same, co alerty na Tablicy). */
export const REQUIRED_SLOTS: Slot[] = ['processor', 'motherboard', 'ram', 'disk'];

/**
 * Słowa pasujące do slotu, szukane w nazwie rodzaju i w nazwie urządzenia (podzespoły mają często wspólny
 * rodzaj „Komputer - desktop”). Porównywane przez `UtilsService.matchKey` - bez spacji i polskich znaków.
 */
const SLOT_KEYWORDS: Record<Slot, string[]> = {
  processor: ['procesor', 'ryzen', 'corei'],
  motherboard: ['plytaglowna', 'motherboard'],
  ram: ['pamiecram', 'ddr'],
  disk: ['dysk', 'ssd', 'hdd', 'nvme', 'm.2', 'evo'],
  graphicCard: ['graficz', 'gaficz', 'geforce', 'radeon'],
  power: ['zasilacz'],
  cooling: ['chlodz', 'wentylator', 'cooler', 'noctua', 'silentloop'],
  computerCase: ['obudowa'],
  keyboard: ['klawiatura', 'keyboard'],
  mouse: ['mysz', 'mouse'],
  soundCard: ['muzyczn', 'dzwiekow', 'soundblaster'],
  display: ['monitor'],
  usb: ['usb', 'pendrive', 'kamer', 'glosnik', 'sluchawk'],
};

/** Ustawiony podzespół rozstrzyga; bez niego zgadujemy po rodzaju i nazwie. */
export function deviceFitsSlot(device: Device, slot: Slot): boolean {
  if (device.componentType) return slotByColumn.get(slot)!.name === device.componentType;
  const key = UtilsService.matchKey(`${device.deviceType?.name ?? ''}|${device.name}`);
  return SLOT_KEYWORDS[slot].some(word => key.includes(word));
}

export function partsOf(computer: DesktopComputer, slot: Slot): Device[] {
  const value = computer[slot];
  if (Array.isArray(value)) return value;
  return value ? [value] : [];
}

export const allParts = (computer: Computer): Device[] =>
  isDesktop(computer) ? COMPONENT_TYPES.flatMap(t => partsOf(computer, t.column)) : [];

export const missingSlots = (computer: Computer): ComponentType[] =>
  isDesktop(computer)
    ? REQUIRED_SLOTS.filter(slot => partsOf(computer, slot).length === 0).map(slot => slotByColumn.get(slot)!)
    : [];

/** Nowy obiekt z podzespołem dodanym do slotu (slot pojedynczy - zastąpiony). */
export function withPart(computer: DesktopComputer, slot: Slot, device: Device): DesktopComputer {
  const single = slotByColumn.get(slot)!.max === 1;
  return { ...computer, [slot]: single ? device : [...partsOf(computer, slot), device] };
}

/** Usuwa jedną sztukę (po pozycji - w slocie mogą być dwa takie same urządzenia). */
export function withoutPart(computer: DesktopComputer, slot: Slot, index: number): DesktopComputer {
  const single = slotByColumn.get(slot)!.max === 1;
  return { ...computer, [slot]: single ? null : partsOf(computer, slot).filter((_, i) => i !== index) };
}

export function computerSpec(computer: Computer): string {
  const parts = isLaptop(computer)
    ? [computer.cpu, computer.gpu, computer.ram, computer.storage]
    : [
        (computer as DesktopComputer).processor?.name,
        (computer as DesktopComputer).graphicCard?.[0]?.name,
        (computer as DesktopComputer).ram?.[0]?.name,
        (computer as DesktopComputer).disk?.[0]?.name,
      ];
  return parts.filter(Boolean).join(' · ') || 'Brak specyfikacji';
}

export const computerLocation = (computer: { id?: number; computerType: string }): RouteLocationRaw => ({
  name: 'ComputerDetail',
  params: { type: computer.computerType.toLowerCase(), id: computer.id },
});
