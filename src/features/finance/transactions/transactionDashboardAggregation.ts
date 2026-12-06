import moment from 'moment';
import type { BankTransaction } from '@/features/finance/transactions/types';
import type { ChartGranularity } from '@/features/finance/transactions/dashboardTypes';

export function bucketKey(date: string, granularity: ChartGranularity): string {
  const m = moment(date);
  if (granularity === 'day') return m.format('YYYY-MM-DD');
  if (granularity === 'week') return m.startOf('isoWeek').format('YYYY-MM-DD');
  return m.startOf('month').format('YYYY-MM');
}

const shortDay = new Intl.DateTimeFormat('pl-PL', { day: 'numeric', month: 'short' });
const shortMonth = new Intl.DateTimeFormat('pl-PL', { month: 'short', year: 'numeric' });

export function bucketLabel(key: string, granularity: ChartGranularity): string {
  if (granularity === 'month') return shortMonth.format(moment(key, 'YYYY-MM').toDate());
  const m = moment(key);
  if (granularity === 'week') {
    return `${shortDay.format(m.toDate())} – ${shortDay.format(m.clone().endOf('isoWeek').toDate())}`;
  }
  return shortDay.format(m.toDate());
}

export function enumerateBuckets(dateFrom: string, dateTo: string, granularity: ChartGranularity): string[] {
  const keys: string[] = [];
  const start = moment(dateFrom);
  const end = moment(dateTo);
  const cursor =
    granularity === 'day'
      ? start.clone().startOf('day')
      : granularity === 'week'
        ? start.clone().startOf('isoWeek')
        : start.clone().startOf('month');

  while (cursor.isSameOrBefore(end, 'day')) {
    keys.push(bucketKey(cursor.format('YYYY-MM-DD'), granularity));
    if (granularity === 'day') cursor.add(1, 'day');
    else if (granularity === 'week') cursor.add(1, 'week');
    else cursor.add(1, 'month');
  }

  return [...new Set(keys)];
}

export function filterTransactionsByCategory(
  transactions: BankTransaction[],
  categoryId: number | null
): BankTransaction[] {
  return transactions.filter(t => {
    if (categoryId === null) return !t.transactionCategory;
    return t.transactionCategory?.id === categoryId;
  });
}

export interface TransactionDay {
  date: string;
  /** np. „Sobota, 5 grudnia” */
  label: string;
  /** Suma dnia ze znakiem (przychody − wydatki). */
  sum: number;
  items: BankTransaction[];
}

const dayFormat = new Intl.DateTimeFormat('pl-PL', { weekday: 'long', day: 'numeric', month: 'long' });

/** Transakcje pogrupowane po dniu, najnowsze na górze. */
export function groupTransactionsByDay(
  transactions: BankTransaction[],
  signedAmount: (t: BankTransaction) => number
): TransactionDay[] {
  const map = new Map<string, BankTransaction[]>();
  for (const t of transactions) {
    const arr = map.get(t.transactionDate);
    if (arr) arr.push(t);
    else map.set(t.transactionDate, [t]);
  }
  return [...map.keys()]
    .sort((a, b) => b.localeCompare(a))
    .map(date => {
      const items = map.get(date)!;
      const label = dayFormat.format(moment(date).toDate());
      return {
        date,
        label: label.charAt(0).toUpperCase() + label.slice(1),
        sum: items.reduce((s, t) => s + signedAmount(t), 0),
        items,
      };
    });
}
