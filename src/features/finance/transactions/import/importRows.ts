import moment from 'moment';
import type { BankTransactionImportRow, PurchaseImportRow } from '@/features/finance/transactions/csvImportTypes';
import type { TransactionCategoryType } from '@/features/finance/transactions/types';
import { UtilsService } from '@/service/UtilsService';

/** Firma „Inne” = nierozpoznana w wyciągu (podpowiedź do sprawdzenia, nie blokuje zapisu). */
export function findOtherFirmId(firms: { id: number; name: string }[]): number | null {
  return firms.find(f => f.name.trim().toLowerCase() === 'inne')?.id ?? null;
}

export const parseImportAmount = (value: string | number) => Math.abs(Number(String(value).replace(',', '.'))) || 0;

/** Rodzaj transakcji: z kategorii, a bez niej - z typu operacji banku. */
export function transactionFlow(row: BankTransactionImportRow): TransactionCategoryType {
  return (
    row.transactionCategory?.type ?? UtilsService.inferCategoryTypeFromTransactionType(row.transactionType) ?? 'EXPENSE'
  );
}

/** Kwota ze znakiem (przychód +, wydatek −). */
export function signedTransactionAmount(row: BankTransactionImportRow): number {
  const amount = parseImportAmount(row.amount);
  return transactionFlow(row) === 'INCOME' ? amount : -amount;
}

/** Co wymaga uwagi w transakcji (puste = nic). */
export function transactionIssues(row: BankTransactionImportRow, otherFirmId: number | null): string[] {
  const issues: string[] = [];
  if (!row.transactionCategory) issues.push('bez kategorii');
  if (!row.idFirm) issues.push('bez firmy');
  else if (otherFirmId !== null && row.idFirm === otherFirmId) issues.push('firma „Inne”');
  return issues;
}

export const transactionNeedsReview = (row: BankTransactionImportRow, otherFirmId: number | null) =>
  transactionIssues(row, otherFirmId).length > 0;

/** Brak, który blokuje zapis transakcji (backend wymaga kategorii i firmy). */
export function transactionBlockingIssue(row: BankTransactionImportRow): string | null {
  if (!row.transactionCategory) return 'Wybierz kategorię.';
  if (!row.idFirm) return 'Wybierz firmę.';
  return null;
}

export function purchaseIssues(row: PurchaseImportRow, otherFirmId: number | null, cardIds: number[]): string[] {
  const issues: string[] = [];
  if (!cardIds.includes(row.idCard)) issues.push('bez karty');
  if (!row.idFirm) issues.push('bez firmy');
  else if (otherFirmId !== null && row.idFirm === otherFirmId) issues.push('firma „Inne”');
  return issues;
}

export const purchaseNeedsReview = (row: PurchaseImportRow, otherFirmId: number | null, cardIds: number[]) =>
  purchaseIssues(row, otherFirmId, cardIds).length > 0;

export function purchaseBlockingIssue(row: PurchaseImportRow, cardIds: number[]): string | null {
  if (!cardIds.includes(row.idCard)) return 'Nie znaleziono karty - wybierz kartę.';
  if (!row.idFirm) return 'Wybierz firmę.';
  return null;
}

const dayMonth = new Intl.DateTimeFormat('pl-PL', { day: '2-digit', month: '2-digit' });
const weekdayLong = new Intl.DateTimeFormat('pl-PL', { weekday: 'long', day: 'numeric', month: 'long' });

/** „04.12” */
export function shortImportDate(value: string): string {
  const d = moment(value, 'YYYY-MM-DD', true);
  return d.isValid() ? dayMonth.format(d.toDate()) : value;
}

/** „środa, 3 grudnia” */
export function longImportDate(value: string): string {
  const d = moment(value, 'YYYY-MM-DD', true);
  return d.isValid() ? weekdayLong.format(d.toDate()) : value;
}

export const formatSignedMoney = (n: number) =>
  `${n > 0 ? '+' : n < 0 ? '−' : ''}${UtilsService.formatCurrency(Math.abs(n)) ?? ''}`;
