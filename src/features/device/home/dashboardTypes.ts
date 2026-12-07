export type DashboardAlertSeverity = 'warn' | 'info';

export interface DashboardAlert {
  id: string;
  severity: DashboardAlertSeverity;
  message: string;
  entityType: 'DEVICE' | 'COMPUTER';
  entityId?: number;
}

export type AuditAction = 'CREATE' | 'UPDATE' | 'DELETE';
export type AuditEntityType = 'DEVICE' | 'COMPUTER';

export interface AuditChangeEntry {
  id: number;
  action: AuditAction;
  entityType: AuditEntityType;
  entityName: string;
  timestamp: Date;
  user?: string;
}

export interface CategoryAggregate {
  name: string;
  count: number;
  totalValue: number;
  colorClass: string;
  barColorClass: string;
}

export interface ComputerListItem {
  id: number;
  name: string;
  summary: string;
  isLaptop: boolean;
  /** Liczba brakujących wymaganych podzespołów (desktop). */
  missingParts: number;
}

export interface RecentPurchaseItem {
  id: number;
  name: string;
  category: string;
  firm: string;
  purchaseDate: Date;
  amount: number;
}

export interface ExpiringItem {
  id: string;
  kind: 'WARRANTY' | 'INSURANCE';
  deviceId: number;
  name: string;
  category: string;
  firm: string;
  endDate: Date;
  daysLeft: number;
}

export interface DeviceSummary {
  activeCount: number;
  activeValue: number;
  computers: number;
  desktops: number;
  laptops: number;
  underWarranty: number;
  warrantyEnding: number;
  year: number;
  yearValue: number;
  yearCount: number;
  previousYearValue: number;
}

export interface ChartDatasetConfig {
  label: string;
  data: number[];
  borderColor: string;
  backgroundColor: string;
}

export interface DeviceChartData {
  /** Lata na osi X (np. "2022", "2023") */
  labels: string[];
  datasets: ChartDatasetConfig[];
  /** Sumy kosztów per kategoria (legenda / pigułki) */
  categoryTotals: { label: string; total: number; color: string }[];
}
