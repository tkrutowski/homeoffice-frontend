import { computed } from 'vue';
import type { Device } from '@/features/device/devices/types';
import type { Computer, DesktopComputer, LaptopComputer } from '@/features/device/computers/types';
import { isLaptop, isDesktop } from '@/features/device/computers/types';
import type {
  CategoryAggregate,
  ComputerListItem,
  DashboardAlert,
  DeviceChartData,
  DeviceSummary,
  ExpiringItem,
  RecentPurchaseItem,
} from '@/features/device/home/dashboardTypes';
import { CATEGORY_COLORS, CHART_LINE_COLORS } from '@/config/deviceDashboardColors';
import { useAuditStore } from '@/stores/audit';
import { useAuthorizationStore } from '@/stores/authorization';
import { UtilsService } from '@/service/UtilsService';
import { useDevicesListQuery } from '@/features/device/devices/queries/useDevicesQueries';
import { useComputersListQuery } from '@/features/device/computers/queries/useComputersQueries';

const UNCATEGORIZED = 'Inne';
const MAX_COMPUTERS = 8;
const MAX_RECENT_PURCHASES = 5;
const MAX_RECENT_CHANGES = 5;
/** Ile dni przed końcem gwarancji / ubezpieczenia urządzenie trafia do „Wymaga uwagi”. */
const EXPIRING_DAYS = 90;
const DAY_MS = 24 * 60 * 60 * 1000;

/** Typy urządzeń scalane w jedną serię „Inne” na wykresie kosztów. */
export const CHART_CATEGORIES_MERGED_INTO_OTHER = ['Konsola', 'Kamery', 'RTV'] as const;

function getCategoryName(device: Device): string {
  return device.deviceType?.name?.trim() || UNCATEGORIZED;
}

/** Nazwa kategorii na wykresie (Konsola, Kamery, RTV → Inne). */
function getChartCategoryName(device: Device): string {
  const name = getCategoryName(device);
  if ((CHART_CATEGORIES_MERGED_INTO_OTHER as readonly string[]).includes(name)) {
    return UNCATEGORIZED;
  }
  return name;
}

function hasValidPurchaseAmount(amount: number | null | undefined): boolean {
  return amount != null && !Number.isNaN(Number(amount));
}

function getPurchaseYear(device: Device): number | null {
  if (!device.purchaseDate) return null;
  const d = new Date(device.purchaseDate);
  return Number.isNaN(d.getTime()) ? null : d.getFullYear();
}

function buildCategoryAggregates(devices: Device[]): CategoryAggregate[] {
  const map = new Map<string, { count: number; totalValue: number }>();

  for (const device of devices) {
    const name = getCategoryName(device);
    const current = map.get(name) ?? { count: 0, totalValue: 0 };
    current.count += 1;
    current.totalValue += Number(device.purchaseAmount) || 0;
    map.set(name, current);
  }

  return [...map.entries()]
    .map(([name, { count, totalValue }]) => ({ name, count, totalValue }))
    .sort((a, b) => b.totalValue - a.totalValue)
    .map((item, index) => {
      const palette = CATEGORY_COLORS[index % CATEGORY_COLORS.length];
      return { ...item, colorClass: palette.text, barColorClass: palette.bar };
    });
}

/** Pełne dni od dziś do `date` (0 = dziś, ujemne = minęło). */
function daysUntil(date: Date | null, today: Date): number | null {
  if (!date) return null;
  const end = new Date(date);
  if (Number.isNaN(end.getTime())) return null;
  end.setHours(0, 0, 0, 0);
  const start = new Date(today);
  start.setHours(0, 0, 0, 0);
  return Math.round((end.getTime() - start.getTime()) / DAY_MS);
}

/** Aktywne urządzenia, którym w ciągu `EXPIRING_DAYS` dni kończy się gwarancja albo ubezpieczenie. */
export function buildExpiringItems(devices: Device[], today = new Date()): ExpiringItem[] {
  const items: ExpiringItem[] = [];

  for (const device of devices) {
    if (device.activeStatus !== 'ACTIVE') continue;
    const sources = [
      ['WARRANTY', device.warrantyEndDate],
      ['INSURANCE', device.insuranceEndDate],
    ] as const;
    for (const [kind, date] of sources) {
      const days = daysUntil(date, today);
      if (days == null || days < 0 || days > EXPIRING_DAYS) continue;
      items.push({
        id: `${kind}-${device.id}`,
        kind,
        deviceId: device.id,
        name: device.name,
        category: getCategoryName(device),
        firm: device.firm?.name ?? '',
        endDate: new Date(date!),
        daysLeft: days,
      });
    }
  }

  return items.sort((a, b) => a.daysLeft - b.daysLeft);
}

function buildSummary(devices: Device[], computers: Computer[], today = new Date()): DeviceSummary {
  const active = devices.filter(d => d.activeStatus === 'ACTIVE');
  const activeComputers = computers.filter(c => c.activeStatus === 'ACTIVE');
  const sum = (list: Device[]) => list.reduce((total, d) => total + (Number(d.purchaseAmount) || 0), 0);
  const boughtIn = (year: number) => devices.filter(d => getPurchaseYear(d) === year);
  const year = today.getFullYear();

  return {
    activeCount: active.length,
    activeValue: sum(active),
    computers: activeComputers.length,
    desktops: activeComputers.filter(isDesktop).length,
    laptops: activeComputers.filter(isLaptop).length,
    underWarranty: active.filter(d => (daysUntil(d.warrantyEndDate, today) ?? -1) >= 0).length,
    warrantyEnding: buildExpiringItems(devices, today).filter(i => i.kind === 'WARRANTY').length,
    year,
    yearValue: sum(boughtIn(year)),
    yearCount: boughtIn(year).length,
    previousYearValue: sum(boughtIn(year - 1)),
  };
}

export function buildDeviceAlerts(devices: Device[]): DashboardAlert[] {
  const alerts: DashboardAlert[] = [];

  for (const device of devices) {
    if (device.activeStatus !== 'ACTIVE') continue;

    if (!device.imageUrl?.length) {
      alerts.push({
        id: `device-${device.id}-image`,
        severity: 'info',
        message: `Urządzenie „${device.name}" nie ma zdjęcia`,
        entityType: 'DEVICE',
        entityId: device.id,
      });
    }
    if (UtilsService.hasEmptyDeviceDetails(device.details)) {
      alerts.push({
        id: `device-${device.id}-desc`,
        severity: 'info',
        message: `Urządzenie „${device.name}" nie ma uzupełnionych szczegółów`,
        entityType: 'DEVICE',
        entityId: device.id,
      });
    }
    if (!device.firm) {
      alerts.push({
        id: `device-${device.id}-firm`,
        severity: 'info',
        message: `Urządzenie „${device.name}" nie ma podanego producenta`,
        entityType: 'DEVICE',
        entityId: device.id,
      });
    }
    if (!device.deviceType) {
      alerts.push({
        id: `device-${device.id}-type`,
        severity: 'warn',
        message: `Urządzenie „${device.name}" nie ma przypisanego typu`,
        entityType: 'DEVICE',
        entityId: device.id,
      });
    }
    if (!device.purchaseDate) {
      alerts.push({
        id: `device-${device.id}-date`,
        severity: 'warn',
        message: `Urządzenie „${device.name}" nie ma daty zakupu`,
        entityType: 'DEVICE',
        entityId: device.id,
      });
    }
    if (!hasValidPurchaseAmount(device.purchaseAmount)) {
      alerts.push({
        id: `device-${device.id}-amount`,
        severity: 'warn',
        message: `Urządzenie „${device.name}" nie ma ceny zakupu`,
        entityType: 'DEVICE',
        entityId: device.id,
      });
    }
  }

  return alerts;
}

export function buildComputerAlerts(computers: Computer[]): DashboardAlert[] {
  const alerts: DashboardAlert[] = [];

  for (const computer of computers) {
    if (computer.activeStatus !== 'ACTIVE') continue;

    // Laptopy mają wbudowaną specyfikację — brak alertów
    if (isLaptop(computer)) {
      continue;
    }

    // Desktop — sprawdzaj komponenty
    if (isDesktop(computer)) {
      const desktop = computer as DesktopComputer;

      if (!desktop.processor) {
        alerts.push({
          id: `computer-${computer.id}-cpu`,
          severity: 'warn',
          message: `${computer.name} — brak przypisanego procesora`,
          entityType: 'COMPUTER',
          entityId: computer.id,
        });
      }
      if (!desktop.motherboard) {
        alerts.push({
          id: `computer-${computer.id}-mb`,
          severity: 'warn',
          message: `${computer.name} — brak przypisanej płyty głównej`,
          entityType: 'COMPUTER',
          entityId: computer.id,
        });
      }
      if (!desktop.ram?.length) {
        alerts.push({
          id: `computer-${computer.id}-ram`,
          severity: 'warn',
          message: `${computer.name} — brak przypisanej pamięci RAM`,
          entityType: 'COMPUTER',
          entityId: computer.id,
        });
      }
      if (!desktop.disk?.length) {
        alerts.push({
          id: `computer-${computer.id}-disk`,
          severity: 'warn',
          message: `${computer.name} — brak przypisanego dysku systemowego`,
          entityType: 'COMPUTER',
          entityId: computer.id,
        });
      }
    }
  }

  return alerts;
}

function formatComputerSummary(computer: Computer): string {
  // Laptopy — wyświetl specyfikację
  if (isLaptop(computer)) {
    const laptop = computer as LaptopComputer;
    const parts = [laptop.cpu, laptop.gpu, laptop.ram, laptop.storage, laptop.display].filter(Boolean);
    if (parts.length > 0) {
      return parts.join(' · ');
    }
    return 'Laptop — wbudowana specyfikacja';
  }

  // Desktop — wyświetl komponenty
  if (isDesktop(computer)) {
    const desktop = computer as DesktopComputer;
    const cpu = desktop.processor?.name ?? 'brak CPU';
    const gpu = desktop.graphicCard?.[0]?.name ?? 'brak GPU';
    const ram = desktop.ram?.length > 0 ? desktop.ram.map(r => r.name).join(', ') : 'brak RAM';
    const disk = desktop.disk?.length > 0 ? desktop.disk.map(d => d.name).join(', ') : 'brak dysku';

    return [cpu, gpu, ram, disk].join(' · ');
  }

  // Fallback — nie powinno się zdarzyć
  return 'Komputer';
}

/** Koszty zakupów z listy urządzeń: oś X - lata (ciągła), serie - kategorie typu urządzenia. */
function buildChartDataByYears(devices: Device[]): DeviceChartData {
  const withDate = devices.filter(d => getPurchaseYear(d) != null);

  if (withDate.length === 0) {
    return { labels: [], datasets: [], categoryTotals: [] };
  }

  const purchaseYears = withDate.map(d => getPurchaseYear(d)!);
  const firstYear = Math.min(...purchaseYears);
  const years = Array.from({ length: Math.max(...purchaseYears) - firstYear + 1 }, (_, i) => firstYear + i);

  const yearly = new Map<string, number[]>();
  for (const device of withDate) {
    const category = getChartCategoryName(device);
    const data = yearly.get(category) ?? years.map(() => 0);
    data[getPurchaseYear(device)! - firstYear] += Number(device.purchaseAmount) || 0;
    yearly.set(category, data);
  }

  const total = (data: number[]) => data.reduce((sum, v) => sum + v, 0);
  const categories = [...yearly.entries()].sort((a, b) => {
    if (a[0] === UNCATEGORIZED) return 1;
    if (b[0] === UNCATEGORIZED) return -1;
    return total(b[1]) - total(a[1]);
  });

  const colorAt = (index: number) => CHART_LINE_COLORS[index % CHART_LINE_COLORS.length];

  return {
    labels: years.map(String),
    datasets: categories.map(([label, data], index) => ({
      label,
      data,
      borderColor: colorAt(index).border,
      backgroundColor: colorAt(index).bg,
    })),
    categoryTotals: categories.map(([label, data], index) => ({
      label,
      total: total(data),
      color: colorAt(index).border,
    })),
  };
}

export function useDeviceDashboard() {
  const authorizationStore = useAuthorizationStore();
  const devicesQuery = useDevicesListQuery();
  const computersQuery = useComputersListQuery(computed(() => authorizationStore.hasAccessComputer));
  const auditStore = useAuditStore();

  const devices = computed(() => devicesQuery.data.value ?? []);
  const computers = computed(() => computersQuery.data.value ?? []);

  const isLoading = computed(() => devicesQuery.isLoading.value || computersQuery.isLoading.value);
  const isLoadingAudit = computed(() => auditStore.loadingAudit);
  const isEmpty = computed(() => devices.value.length === 0 && computers.value.length === 0);

  const summary = computed(() => buildSummary(devices.value, computers.value));
  const categories = computed(() => buildCategoryAggregates(devices.value.filter(d => d.activeStatus === 'ACTIVE')));
  const chartData = computed(() => buildChartDataByYears(devices.value));

  const expiring = computed(() => buildExpiringItems(devices.value));
  const computerAlerts = computed(() => buildComputerAlerts(computers.value));
  const dataGaps = computed(() => buildDeviceAlerts(devices.value));

  const computerListItems = computed((): ComputerListItem[] =>
    computers.value
      .filter(c => c.id !== undefined && c.activeStatus === 'ACTIVE')
      .slice(0, MAX_COMPUTERS)
      .map(c => ({
        id: c.id!,
        name: c.name,
        summary: formatComputerSummary(c),
        isLaptop: isLaptop(c),
        missingParts: computerAlerts.value.filter(a => a.entityId === c.id).length,
      }))
  );

  const recentPurchases = computed((): RecentPurchaseItem[] =>
    devices.value
      .filter(d => d.purchaseDate != null)
      .sort((a, b) => new Date(b.purchaseDate!).getTime() - new Date(a.purchaseDate!).getTime())
      .slice(0, MAX_RECENT_PURCHASES)
      .map(d => ({
        id: d.id,
        name: d.name,
        category: getCategoryName(d),
        firm: d.firm?.name ?? '',
        purchaseDate: new Date(d.purchaseDate!),
        amount: Number(d.purchaseAmount) || 0,
      }))
  );

  const recentChanges = computed(() => auditStore.recentChanges);

  async function loadDashboardData() {
    await auditStore.fetchDashboardRecentChanges(MAX_RECENT_CHANGES);
  }

  return {
    isLoading,
    isLoadingAudit,
    isEmpty,
    loadDashboardData,
    summary,
    categories,
    chartData,
    expiring,
    computerAlerts,
    dataGaps,
    computerListItems,
    recentPurchases,
    recentChanges,
  };
}
