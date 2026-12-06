export type ChartGranularity = 'day' | 'week' | 'month';

/** Okres Analizy: miesiąc, 3 miesiące kończące się wybranym miesiącem, rok, własny zakres. */
export type PeriodMode = 'month' | 'quarter' | 'year' | 'custom';

export interface CategoryBreakdownItem {
  categoryId: number | null;
  categoryName: string;
  count: number;
  total: number;
  color: string;
  icon?: string | null;
}

/** Przychody i wydatki w kolejnych przedziałach + bilans narastająco od początku okresu. */
export interface FlowBucketData {
  labels: string[];
  income: number[];
  expenses: number[];
  cumulative: number[];
}
