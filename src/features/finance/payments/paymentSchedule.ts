import { UtilsService } from '@/service/UtilsService';
import type { Loan, LoanInstallment } from '@/features/finance/loans/types';
import { loanCostBreakdown } from '@/features/finance/loans/loanCost';
import type { Fee, FeeInstallment } from '@/features/finance/fees/types';
import { PaymentStatus, type Installment, type Payment } from '@/features/finance/payments/types';

/** Strona harmonogramu (`PaymentScheduleView`) dla kredytu albo opłaty - wspólny model obu. */
export type ScheduleKind = 'loan' | 'fee';

/**
 * Stan raty: zapłacona w terminie / po terminie, zaległa, do zapłaty; `skipped` - niezapłacona rata zamkniętej
 * płatności (np. opłata wykupiona przed czasem) - to nie zaległość.
 */
export type ScheduleInstallmentState = 'paid' | 'late' | 'overdue' | 'pending' | 'skipped';

export interface ScheduleInstallment {
  key: string;
  /** Nr raty (kredyt) albo kolejny numer w harmonogramie (opłata). */
  number: number;
  installment: Installment;
  deadline: Date | null;
  toPay: number;
  paid: number;
  paymentDate: Date | null;
  state: ScheduleInstallmentState;
  isNext: boolean;
  /** Rozbicie raty i saldo po racie - tylko harmonogram kredytu z banku. */
  principal: number | null;
  interest: number | null;
  balance: number | null;
}

export interface ScheduleInfoRow {
  label: string;
  value: string;
  /** `cost` - koszt (czerwony), `strong` - pogrubiony koszt. */
  tone?: 'cost' | 'strong';
}

export interface PaymentSchedule {
  kind: ScheduleKind;
  /** Obiekt jak z listy płatności - dla `PayInstallmentDialog` / `PaymentStatusConfirm`. */
  payment: Payment;
  name: string;
  status: PaymentStatus;
  statusLabel: string;
  amountLabel: string;
  amount: number;
  issuerName: string;
  startDate: Date | null;
  endDate: Date | null;
  installments: ScheduleInstallment[];
  next: ScheduleInstallment | null;
  paidCount: number;
  paidSum: number;
  remainingSum: number;
  remainingCount: number;
  /** Udział spłaty wg harmonogramu (zapłacone / (zapłacone + pozostałe)), nie wg kwoty umowy. */
  percent: number;
  infoRows: ScheduleInfoRow[];
  /** Raty mają rozbicie na kapitał / odsetki / saldo (harmonogram z banku) - dodatkowe kolumny. */
  hasSplit: boolean;
  /**
   * Kapitał do spłaty = saldo po ostatniej zapłaconej racie (kwota przy wcześniejszej spłacie); przed pierwszą
   * wpłatą - saldo po 1. racie + jej kapitał. `null` bez rozbicia raty.
   */
  principalLeft: number | null;
}

const isValidDate = (date: Date | null | undefined): date is Date =>
  date instanceof Date && !Number.isNaN(date.getTime());
const startOfDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
/** `formatCurrency` zwraca `undefined` dla braku wartości. */
const money = (value: number) => UtilsService.formatCurrency(value) ?? '—';
const signedMoney = (value: number) => `${value > 0 ? '+' : value < 0 ? '−' : ''}${money(Math.abs(value))}`;
const round2 = (value: number) => Math.round(value * 100) / 100;
const formatDate = (date: Date | null | undefined) => UtilsService.formatDateToString(date ?? undefined) || '—';
const optionalNumber = (value: number | null | undefined) =>
  value === null || value === undefined || Number.isNaN(Number(value)) ? null : Number(value);
const percentLabel = (value: number) => `${value.toLocaleString('pl-PL', { maximumFractionDigits: 3 })} %`;

function statusLabel(status: PaymentStatus): string {
  if (status === PaymentStatus.PAID) return 'Spłacony';
  if (status === PaymentStatus.OVER_DUE) return 'Po terminie';
  if (status === PaymentStatus.TO_PAY) return 'W trakcie spłaty';
  return '—';
}

interface RawInstallment {
  installment: Installment;
  id: number;
  number: number | null;
  principal?: number | null;
  interest?: number | null;
  balance?: number | null;
}

/** Sortowanie i stany rat - wspólne dla kredytu i opłaty. */
function buildInstallments(raw: RawInstallment[], closed: boolean, today: Date) {
  const sorted = [...raw].sort((a, b) => {
    const da = a.installment.paymentDeadline?.getTime() ?? Number.POSITIVE_INFINITY;
    const db = b.installment.paymentDeadline?.getTime() ?? Number.POSITIVE_INFINITY;
    return da - db || (a.number ?? a.id) - (b.number ?? b.id);
  });
  const items: ScheduleInstallment[] = sorted.map((r, index) => {
    const i = r.installment;
    const paid = i.paymentStatus === PaymentStatus.PAID || isValidDate(i.paymentDate);
    const deadline = isValidDate(i.paymentDeadline) ? i.paymentDeadline : null;
    let state: ScheduleInstallmentState;
    if (paid) {
      state =
        deadline && isValidDate(i.paymentDate) && startOfDay(i.paymentDate) > startOfDay(deadline) ? 'late' : 'paid';
    } else if (closed) {
      state = 'skipped';
    } else {
      state = deadline && startOfDay(deadline) < startOfDay(today) ? 'overdue' : 'pending';
    }
    return {
      key: String(r.id),
      number: r.number ?? index + 1,
      installment: i,
      deadline,
      toPay: Number(i.installmentAmountToPay) || 0,
      paid: Number(i.installmentAmountPaid) || 0,
      paymentDate: isValidDate(i.paymentDate) ? i.paymentDate : null,
      state,
      isNext: false,
      principal: optionalNumber(r.principal),
      interest: optionalNumber(r.interest),
      balance: optionalNumber(r.balance),
    };
  });
  const next = items.find(item => item.state === 'overdue' || item.state === 'pending') ?? null;
  if (next) next.isNext = true;

  const paidItems = items.filter(item => item.state === 'paid' || item.state === 'late');
  const unpaidItems = items.filter(item => item.state === 'overdue' || item.state === 'pending');
  const paidSum = paidItems.reduce((sum, item) => sum + item.paid, 0);
  const remainingSum = unpaidItems.reduce((sum, item) => sum + Math.max(0, item.toPay - item.paid), 0);
  const deadlines = items.map(item => item.deadline).filter(isValidDate);
  return {
    items,
    next,
    paidCount: paidItems.length,
    paidSum,
    remainingSum,
    remainingCount: unpaidItems.length,
    percent: paidSum + remainingSum > 0 ? Math.min(100, (paidSum / (paidSum + remainingSum)) * 100) : 0,
    endDate: deadlines.length ? new Date(Math.max(...deadlines.map(d => d.getTime()))) : null,
  };
}

export function scheduleFromLoan(loan: Loan, today: Date = new Date()): PaymentSchedule {
  const built = buildInstallments(
    loan.installmentList.map((i: LoanInstallment) => ({
      installment: i,
      id: i.idLoanInstallment,
      number: i.installmentNumber ?? null,
      principal: i.principalAmount,
      interest: i.interestAmount,
      balance: i.balanceAfter,
    })),
    loan.loanStatus === PaymentStatus.PAID,
    today
  );
  const cost = loanCostBreakdown(loan);
  const financed = loan.commissionFinanced && cost.commission > 0;
  // O ile zapłacone raty różnią się od harmonogramu (− mniej, + więcej) - to nie odsetki.
  const paidDifference = round2(
    built.items
      .filter(item => item.state === 'paid' || item.state === 'late')
      .reduce((sum, item) => sum + item.paid - item.toPay, 0)
  );
  // Koszt po wpłatach: zapłacone + pozostałe raty (+ prowizja osobno) − kwota kredytu.
  const actualCost = built.paidSum + built.remainingSum + (financed ? 0 : cost.commission) - (Number(loan.amount) || 0);
  const commissionValue =
    cost.commission > 0 ? `${money(cost.commission)} · ${financed ? 'w ratach' : 'osobno'}` : 'brak';
  const hasSplit = built.items.some(item => item.principal !== null || item.balance !== null);
  const byNumber = [...built.items].sort((a, b) => a.number - b.number);
  const lastPaid = [...byNumber].reverse().find(item => item.state === 'paid' || item.state === 'late');
  const firstItem = byNumber[0];
  const principalLeft = !hasSplit
    ? null
    : lastPaid
      ? lastPaid.balance
      : firstItem && firstItem.balance !== null && firstItem.principal !== null
        ? round2(firstItem.balance + firstItem.principal)
        : null;
  const fromBank = loan.scheduleSource === 'BANK';
  const rateTypeLabel =
    loan.interestRateType === 'FIXED' ? 'stałe' : loan.interestRateType === 'VARIABLE' ? 'zmienne' : null;
  const rateValue = [rateTypeLabel, loan.interestRate !== null ? percentLabel(Number(loan.interestRate)) : null]
    .filter(Boolean)
    .join(' · ');
  const optionalRows = (rows: (ScheduleInfoRow | false)[]) => rows.filter((row): row is ScheduleInfoRow => !!row);
  const paymentRows: ScheduleInfoRow[] =
    paidDifference !== 0
      ? [
          { label: 'Wpłaty a harmonogram', value: signedMoney(paidDifference) },
          { label: 'Koszt po wpłatach', value: money(actualCost), tone: 'cost' },
        ]
      : [];

  return {
    kind: 'loan',
    payment: {
      id: loan.id,
      idUser: loan.idUser,
      name: loan.name,
      paymentDay: built.next?.deadline?.getDate() ?? 0,
      paymentType: 'LOAN',
      paymentStatus: loan.loanStatus,
      installments: loan.installmentList,
      idIssuer: loan.bank?.id ?? 0,
    },
    name: loan.name,
    status: loan.loanStatus,
    statusLabel: statusLabel(loan.loanStatus),
    amountLabel: 'Kwota kredytu',
    amount: loan.amount,
    issuerName: loan.bank?.name ?? '',
    startDate: loan.date,
    endDate: built.endDate,
    installments: built.items,
    next: built.next,
    paidCount: built.paidCount,
    paidSum: built.paidSum,
    remainingSum: built.remainingSum,
    remainingCount: built.remainingCount,
    percent: built.percent,
    infoRows: [
      { label: 'Bank', value: loan.bank?.name ?? '—' },
      { label: 'Nr kredytu', value: loan.loanNumber || '—' },
      { label: 'Nr konta', value: UtilsService.maskAccountNumber(loan.accountNumber) || '—' },
      { label: 'Data umowy', value: formatDate(loan.date) },
      ...optionalRows([
        !!loan.disbursementDate && { label: 'Data wypłaty', value: formatDate(loan.disbursementDate) },
        !!rateValue && { label: 'Oprocentowanie', value: rateValue },
        loan.rrso !== null && { label: 'RRSO', value: percentLabel(Number(loan.rrso)) },
      ]),
      { label: 'Pierwsza rata', value: formatDate(loan.firstPaymentDate) },
      { label: 'Termin całkowitej spłaty', value: formatDate(built.endDate) },
      { label: 'Liczba rat', value: String(loan.numberOfInstallments ?? '—') },
      fromBank
        ? { label: 'Kwota raty (aktualna)', value: money(built.next?.toPay ?? loan.installmentAmount) }
        : { label: 'Kwota raty', value: money(loan.installmentAmount) },
      { label: 'Prowizja', value: commissionValue, tone: cost.commission > 0 ? 'cost' : undefined },
      ...optionalRows([cost.insurance > 0 && { label: 'Ubezpieczenie', value: money(cost.insurance), tone: 'cost' }]),
      { label: 'Odsetki wg harmonogramu', value: money(cost.interest), tone: 'cost' },
      { label: 'Całkowity koszt kredytu', value: money(cost.totalCost), tone: 'strong' },
      { label: 'Do zapłaty razem', value: money(cost.totalToPay) },
      ...paymentRows,
      { label: 'Spłacono rat', value: `${built.paidCount} z ${loan.numberOfInstallments}` },
    ],
    hasSplit,
    principalLeft,
  };
}

export function scheduleFromFee(fee: Fee, today: Date = new Date()): PaymentSchedule {
  const built = buildInstallments(
    fee.installmentList.map((i: FeeInstallment) => ({ installment: i, id: i.idFeeInstallment, number: null })),
    fee.feeStatus === PaymentStatus.PAID,
    today
  );
  const plannedCost = fee.installmentList.reduce((sum, i) => sum + (Number(i.installmentAmountToPay) || 0), 0);
  const currentDifference = fee.installmentList
    .filter(i => i.paymentStatus === PaymentStatus.PAID)
    .reduce((sum, i) => sum + (i.installmentAmountPaid - i.installmentAmountToPay), 0);
  // Koszt rzeczywisty znany dopiero, gdy wszystkie opłaty są wpłacone.
  const allPaid = fee.installmentList.filter(i => i.installmentAmountPaid !== 0).length === fee.numberOfPayments;
  const realCost = allPaid
    ? fee.installmentList.reduce((sum, i) => sum + (Number(i.installmentAmountPaid) || 0), 0)
    : 0;

  return {
    kind: 'fee',
    payment: {
      id: fee.id,
      idUser: fee.idUser,
      name: fee.name,
      paymentDay: built.next?.deadline?.getDate() ?? 0,
      paymentType: 'FEE',
      paymentStatus: fee.feeStatus,
      installments: fee.installmentList,
      idIssuer: fee.firm?.id ?? 0,
    },
    name: fee.name,
    status: fee.feeStatus,
    statusLabel: statusLabel(fee.feeStatus),
    amountLabel: 'Kwota opłaty',
    amount: fee.amount,
    issuerName: fee.firm?.name ?? '',
    startDate: fee.date,
    endDate: built.endDate,
    installments: built.items,
    next: built.next,
    paidCount: built.paidCount,
    paidSum: built.paidSum,
    remainingSum: built.remainingSum,
    remainingCount: built.remainingCount,
    percent: built.percent,
    infoRows: [
      { label: 'Firma', value: fee.firm?.name ?? '—' },
      { label: 'Nr umowy', value: fee.feeNumber || '—' },
      { label: 'Nr konta', value: UtilsService.maskAccountNumber(fee.accountNumber) || '—' },
      { label: 'Data umowy', value: formatDate(fee.date) },
      { label: 'Pierwsza opłata', value: formatDate(fee.firstPaymentDate) },
      { label: 'Termin całkowitej spłaty', value: formatDate(built.endDate) },
      { label: 'Częstotliwość', value: fee.feeFrequency?.viewName ?? '—' },
      { label: 'Liczba opłat', value: String(fee.numberOfPayments ?? '—') },
      { label: 'Koszt planowany', value: money(plannedCost), tone: 'cost' },
      { label: 'Obecna różnica', value: money(currentDifference), tone: 'cost' },
      { label: 'Koszt rzeczywisty', value: allPaid ? money(realCost) : '—', tone: 'strong' },
      { label: 'Wpłacono', value: `${built.paidCount} z ${fee.numberOfPayments}` },
    ],
    hasSplit: false,
    principalLeft: null,
  };
}
