import { UtilsService } from '@/service/UtilsService';
import type { LoanInstallment } from '@/features/finance/loans/types';
import { PaymentStatus } from '@/features/finance/payments/types';

/**
 * Kontrole harmonogramu z banku w przeglądarce - te same reguły co `LoanScheduleNormalizer` w backendzie (trzymaj je
 * zgodne), żeby po edycji / dodaniu raty w podglądzie ostrzeżenia liczyły się od nowa bez ponownego odczytu przez AI.
 * Saldo zawsze PO racie. Ostrzeżenia nie blokują zapisu.
 */

const CENT = 0.01;
const BALANCE_TOLERANCE = 0.02;
const PRINCIPAL_SUM_TOLERANCE = 0.05;
/** Odstęp między terminami, powyżej którego zakładamy brakujący wiersz (raty miesięczne). */
const MAX_DAYS_BETWEEN_INSTALLMENTS = 40;
const MAX_MESSAGES_PER_CHECK = 5;
const DAY_MS = 24 * 60 * 60 * 1000;

const round2 = (value: number) => Math.round(value * 100) / 100;
const close = (a: number, b: number, tolerance: number) => Math.abs(a - b) <= tolerance + 1e-9;
const pln = (value: number) => UtilsService.formatCurrency(round2(value)) ?? `${round2(value)} zł`;
const formatDate = (date: Date) => date.toLocaleDateString('pl-PL');
const has = (value: number | null | undefined): value is number => value !== null && value !== undefined;
const daysBetween = (a: Date, b: Date) =>
  Math.round(
    (Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()) - Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) /
      DAY_MS
  );

function limited(messages: string[]): string[] {
  if (messages.length <= MAX_MESSAGES_PER_CHECK) return messages;
  return [...messages.slice(0, MAX_MESSAGES_PER_CHECK), `… i ${messages.length - MAX_MESSAGES_PER_CHECK} podobnych.`];
}

/** Ostrzeżenia dla harmonogramu posortowanego po numerze raty. */
export function scheduleWarnings(installments: LoanInstallment[], expectedPrincipal: number | null): string[] {
  if (installments.length === 0) return [];
  const warnings: string[] = [];

  const mismatches: string[] = [];
  let withoutSplit = 0;
  for (const i of installments) {
    if (!has(i.principalAmount) || !has(i.interestAmount)) {
      withoutSplit++;
      continue;
    }
    const sum = i.principalAmount + i.interestAmount;
    if (!close(sum, i.installmentAmountToPay, CENT))
      mismatches.push(
        `Rata nr ${i.installmentNumber}: kapitał + odsetki = ${pln(sum)}, a rata to ${pln(i.installmentAmountToPay)}.`
      );
  }
  warnings.push(...limited(mismatches));
  if (withoutSplit > 0 && withoutSplit < installments.length)
    warnings.push(`Raty bez rozbicia na kapitał i odsetki: ${withoutSplit}.`);

  const breaks: string[] = [];
  for (let k = 1; k < installments.length; k++) {
    const previous = installments[k - 1];
    const current = installments[k];
    if (!has(previous.balanceAfter) || !has(current.balanceAfter) || !has(current.principalAmount)) continue;
    const expected = previous.balanceAfter - current.principalAmount;
    if (!close(expected, current.balanceAfter, BALANCE_TOLERANCE))
      breaks.push(
        `Saldo po racie nr ${current.installmentNumber} nie zgadza się z poprzednim (różnica ${pln(
          Math.abs(expected - current.balanceAfter)
        )}) - może brakować wiersza.`
      );
  }
  warnings.push(...limited(breaks));
  const last = installments[installments.length - 1];
  if (has(last.balanceAfter) && !close(last.balanceAfter, 0, BALANCE_TOLERANCE))
    warnings.push(`Saldo po ostatniej racie to ${pln(last.balanceAfter)}, a nie 0 - harmonogram może być niepełny.`);

  if (expectedPrincipal && expectedPrincipal > 0 && installments.every(i => has(i.principalAmount))) {
    const sum = installments.reduce((total, i) => total + (i.principalAmount ?? 0), 0);
    if (!close(sum, expectedPrincipal, PRINCIPAL_SUM_TOLERANCE))
      warnings.push(
        `Suma rat kapitałowych (${pln(sum)}) różni się od kwoty kredytu (${pln(expectedPrincipal)}) o ${pln(
          Math.abs(sum - expectedPrincipal)
        )}.`
      );
  }

  const gaps: string[] = [];
  for (let k = 1; k < installments.length; k++) {
    const previous = installments[k - 1].paymentDeadline;
    const current = installments[k].paymentDeadline;
    if (previous && current && daysBetween(previous, current) > MAX_DAYS_BETWEEN_INSTALLMENTS)
      gaps.push(
        `Między ratą nr ${k} (${formatDate(previous)}) a nr ${k + 1} (${formatDate(current)}) prawdopodobnie brakuje raty.`
      );
  }
  warnings.push(...limited(gaps));
  return warnings;
}

/** Podpowiedź brakującej raty w luce między terminami - kwoty wyliczone z sald, gdy się da. */
export interface MissingInstallment {
  /** Indeks raty, przed którą trzeba wstawić brakującą. */
  beforeIndex: number;
  installment: LoanInstallment;
  /** Kapitał / odsetki / saldo wyliczone z sald sąsiednich rat (inaczej tylko termin i kwota poprzedniej raty). */
  fromBalances: boolean;
}

function addMonth(date: Date): Date {
  const next = new Date(date.getFullYear(), date.getMonth() + 1, 1);
  const lastDay = new Date(next.getFullYear(), next.getMonth() + 1, 0).getDate();
  return new Date(next.getFullYear(), next.getMonth(), Math.min(date.getDate(), lastDay));
}

/**
 * Pierwsza luka w harmonogramie (odstęp > 40 dni) jako gotowa rata: termin = poprzedni + 1 miesiąc, kwota jak
 * w poprzedniej racie, a saldo po brakującej = saldo po następnej + jej kapitał, więc kapitał brakującej =
 * saldo poprzedniej − to saldo, odsetki = rata − kapitał (Millennium: 823,03 + 141,25 = 964,28).
 */
export function findMissingInstallment(installments: LoanInstallment[]): MissingInstallment | null {
  for (let k = 1; k < installments.length; k++) {
    const previous = installments[k - 1];
    const next = installments[k];
    if (!previous.paymentDeadline || !next.paymentDeadline) continue;
    if (daysBetween(previous.paymentDeadline, next.paymentDeadline) <= MAX_DAYS_BETWEEN_INSTALLMENTS) continue;

    const amount = previous.installmentAmountToPay;
    const canUseBalances = has(previous.balanceAfter) && has(next.balanceAfter) && has(next.principalAmount);
    const balanceAfter = canUseBalances ? round2(next.balanceAfter! + next.principalAmount!) : null;
    const principal = canUseBalances ? round2(previous.balanceAfter! - balanceAfter!) : null;
    return {
      beforeIndex: k,
      fromBalances: canUseBalances,
      installment: {
        idLoanInstallment: 0,
        idLoan: previous.idLoan,
        installmentNumber: 0,
        installmentAmountToPay: amount,
        installmentAmountPaid: 0,
        paymentDeadline: addMonth(previous.paymentDeadline),
        paymentDate: null,
        paymentStatus: PaymentStatus.TO_PAY,
        principalAmount: principal,
        interestAmount: principal !== null ? round2(amount - principal) : null,
        balanceAfter,
      },
    };
  }
  return null;
}

/** Raty po terminie, numerowane od 1 - po dodaniu / edycji raty w podglądzie. */
export function renumberSchedule(installments: LoanInstallment[]): LoanInstallment[] {
  return [...installments]
    .sort((a, b) => (a.paymentDeadline?.getTime() ?? 0) - (b.paymentDeadline?.getTime() ?? 0))
    .map((installment, index) => ({ ...installment, installmentNumber: index + 1 }));
}
