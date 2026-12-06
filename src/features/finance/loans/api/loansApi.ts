import moment from 'moment';
import httpCommon from '@/config/http-common';
import type { Loan, LoanFromPurchasesDraft, LoanInstallment, ParsedLoanSchedule } from '@/features/finance/loans/types';
import type { LoanPageParams } from '@/features/finance/_shared/queryKeys';
import type { StatusType } from '@/types/StatusType';
import { PaymentStatus } from '@/features/finance/payments/types';
import { parsePurchase } from '@/features/finance/purchases/api/purchasesApi';

export type LoansPageResult = {
  content: Loan[];
  totalElements: number;
  number: number;
};

function parseLoanInstallment(installment: LoanInstallment): LoanInstallment {
  return {
    ...installment,
    paymentDeadline: installment.paymentDeadline ? new Date(installment.paymentDeadline) : null,
    paymentDate: installment.paymentDate ? new Date(installment.paymentDate) : null,
  };
}

export function parseLoan(loan: Loan): Loan {
  return {
    ...loan,
    date: loan.date ? new Date(loan.date) : null,
    firstPaymentDate: loan.firstPaymentDate ? new Date(loan.firstPaymentDate) : null,
    disbursementDate: loan.disbursementDate ? new Date(loan.disbursementDate) : null,
    interestRate: loan.interestRate ?? null,
    interestRateType: loan.interestRateType ?? null,
    rrso: loan.rrso ?? null,
    insuranceCost: loan.insuranceCost ?? null,
    scheduleSource: loan.scheduleSource ?? 'CALCULATED',
    installmentList: (loan.installmentList ?? []).map(parseLoanInstallment),
  };
}

function buildLoanSearchParams(params: LoanPageParams): URLSearchParams {
  const search = new URLSearchParams({
    page: params.page.toString(),
    size: params.size.toString(),
    sort: params.sort,
    direction: params.direction,
  });
  if (params.globalFilter) search.append('globalFilter', params.globalFilter);
  if (params.name) search.append('name', params.name);
  if (params.idBank) search.append('idBank', params.idBank.toString());
  if (params.idUser) search.append('idUser', params.idUser.toString());
  if (params.date) search.append('date', params.date);
  if (params.dateComparisonType) search.append('dateComparisonType', params.dateComparisonType);
  if (params.amount !== undefined && params.amount !== null) search.append('amount', params.amount.toString());
  if (params.amountComparisonType) search.append('amountComparisonType', params.amountComparisonType);
  if (params.status) search.append('status', params.status);
  return search;
}

export async function fetchLoansPage(params: LoanPageParams): Promise<LoansPageResult> {
  const search = buildLoanSearchParams(params);
  const response = await httpCommon.get(`/v1/finance/loan/page?${search.toString()}`);
  return {
    content: (response.data.content ?? []).map(parseLoan),
    totalElements: response.data.totalElements,
    number: response.data.number,
  };
}

export async function fetchLoan(loanId: number): Promise<Loan | null> {
  const response = await httpCommon.get(`/v1/finance/loan/${loanId}`);
  return response.data ? parseLoan(response.data) : null;
}

const isoDate = (date: Date | null) => (date ? moment(date).format('YYYY-MM-DD') : null);

function toInstallmentPayload(installment: LoanInstallment) {
  return {
    ...installment,
    paymentDeadline: isoDate(installment.paymentDeadline),
    paymentDate: isoDate(installment.paymentDate),
  };
}

/**
 * `installmentList`: przy nowym kredycie niepusta lista = harmonogram z banku (backend zapisuje te raty), pusta =
 * równe raty. Przy edycji (PUT) backend listę ignoruje - harmonogram zmienia tylko `replaceLoanSchedule`.
 */
export function toLoanPayload(loan: Loan) {
  return {
    ...loan,
    date: isoDate(loan.date),
    firstPaymentDate: isoDate(loan.firstPaymentDate),
    disbursementDate: isoDate(loan.disbursementDate),
    installmentList: loan.installmentList.map(toInstallmentPayload),
  };
}

export async function createLoan(loan: Loan): Promise<Loan> {
  const response = await httpCommon.post(`/v1/finance/loan`, toLoanPayload(loan));
  return parseLoan(response.data);
}

export async function updateLoan(loan: Loan): Promise<Loan> {
  const response = await httpCommon.put(`/v1/finance/loan`, toLoanPayload(loan));
  return parseLoan(response.data);
}

export async function deleteLoan(loanId: number): Promise<void> {
  await httpCommon.delete(`/v1/finance/loan/${loanId}`);
}

export async function updateLoanStatus(loanId: number, status: PaymentStatus): Promise<void> {
  await httpCommon.put(`/v1/finance/loan/status/${loanId}`, { value: status });
}

/**
 * Zapis raty. `idCard` (opcjonalny) = rata zapłacona kartą kredytową: przy zmianie na PAID backend tworzy zakup TO_PAY
 * na tej karcie (wydatek powstanie dopiero przy spłacie zakupu). Przy innych zmianach backend go ignoruje.
 */
export async function updateLoanInstallment(
  installment: LoanInstallment,
  idCard?: number | null
): Promise<Loan | null> {
  await httpCommon.put(
    `/v1/finance/loan/installment`,
    toInstallmentPayload(installment),
    idCard ? { params: { idCard } } : undefined
  );
  return fetchLoan(installment.idLoan);
}

export interface LoanScheduleSource {
  files: File[];
  text: string;
  /** Kwota kredytu + prowizja w ratach - backend sprawdza z nią sumę rat kapitałowych. */
  expectedPrincipal: number | null;
}

/**
 * Odczyt harmonogramu z banku przez AI (nic nie zapisuje). Kilka plików naraz (np. kolejne zrzuty ekranu) i/lub
 * wklejony tekst. 400 = brak harmonogramu / zły plik, 503 = model AI niedostępny. **Gotcha:** `http-common` ma
 * domyślne `Content-type: application/json` - nadpisujemy na multipart (przeglądarka dokłada `boundary`).
 */
export async function parseLoanSchedule(source: LoanScheduleSource): Promise<ParsedLoanSchedule> {
  const form = new FormData();
  source.files.forEach(file => form.append('files', file, file.name));
  if (source.text.trim()) form.append('text', source.text);
  if (source.expectedPrincipal && source.expectedPrincipal > 0)
    form.append('expectedPrincipal', source.expectedPrincipal.toFixed(2));
  const response = await httpCommon.post(`/v1/finance/loan/schedule/parse`, form, {
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: 5 * 60 * 1000,
  });
  const data = response.data;
  return {
    installmentList: (data.installmentList ?? []).map(parseLoanInstallment),
    loanAmount: data.loanAmount ?? null,
    interestRate: data.interestRate ?? null,
    interestRateType: data.interestRateType ?? null,
    rrso: data.rrso ?? null,
    disbursementDate: data.disbursementDate ? new Date(data.disbursementDate) : null,
    balanceBeforePayment: Boolean(data.balanceBeforePayment),
    warnings: data.warnings ?? [],
    notes: data.notes ?? [],
  };
}

/** Harmonogram z banku dla istniejącego kredytu - raty po numerze, wpłaty zostają (zapłaconej raty nie można usunąć). */
export async function replaceLoanSchedule(loanId: number, installments: LoanInstallment[]): Promise<Loan> {
  const response = await httpCommon.put(`/v1/finance/loan/${loanId}/schedule`, installments.map(toInstallmentPayload));
  return parseLoan(response.data);
}

/** Podgląd przed zamianą zaznaczonych zakupów na kredyt — nie blokuje na niczym poza pustą listą / nieistniejącym id. */
export async function fetchLoanFromPurchasesDraft(purchaseIds: number[]): Promise<LoanFromPurchasesDraft> {
  const response = await httpCommon.get(`/v1/finance/loan/from-purchases/draft`, {
    params: { purchaseIds: purchaseIds.join(',') },
  });
  const data = response.data;
  return {
    suggestedAmount: Number(data.suggestedAmount),
    suggestedName: data.suggestedName ?? '',
    suggestedDate: data.suggestedDate ? new Date(data.suggestedDate) : null,
    purchases: (data.purchases ?? []).map(parsePurchase),
    warnings: data.warnings ?? [],
  };
}

/** Właściwa konwersja — zaznaczone zakupy dostają idLoan + status CONVERTED, znikają z list „do zapłaty”. */
export async function convertPurchasesToLoan(purchaseIds: number[], loan: Loan): Promise<Loan> {
  const response = await httpCommon.post(`/v1/finance/loan/from-purchases`, {
    purchaseIds,
    loan: toLoanPayload(loan),
  });
  return parseLoan(response.data);
}

export async function fetchLoansByYearAndStatusAndUser(
  year: number,
  status: StatusType,
  userId?: number
): Promise<Loan[]> {
  const params: LoanPageParams = {
    page: 0,
    size: 1000,
    sort: 'date',
    direction: 'DESC',
  };
  if (status === 'TO_PAY' || status === 'PAID') params.status = status;
  if (userId) params.idUser = userId;

  const { content } = await fetchLoansPage(params);
  return content.filter(loan =>
    loan.installmentList.some(
      installment => installment.paymentDeadline && new Date(installment.paymentDeadline).getFullYear() === year
    )
  );
}
