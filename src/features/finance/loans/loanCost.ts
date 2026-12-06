import type { Loan } from '@/features/finance/loans/types';

export interface LoanCostBreakdown {
  /** Liczba rat × kwota raty. */
  sumOfInstallments: number;
  commission: number;
  /** Odsetki wg harmonogramu (bez prowizji). */
  interest: number;
  /** Odsetki + prowizja. */
  totalCost: number;
  /** Raty + prowizja zapłacona osobno. */
  totalToPay: number;
}

/**
 * Koszt kredytu. `amount` = całkowita kwota kredytu z umowy (wypłacona). Prowizja w ratach (`commissionFinanced`)
 * siedzi w sumie rat: odsetki = raty − kwota − prowizja; zapłacona osobno: odsetki = raty − kwota, a do zapłaty
 * dochodzi prowizja.
 */
export function loanCostBreakdown(
  loan: Pick<Loan, 'amount' | 'loanCost' | 'commissionFinanced' | 'numberOfInstallments' | 'installmentAmount'>
): LoanCostBreakdown {
  const sumOfInstallments = (Number(loan.numberOfInstallments) || 0) * (Number(loan.installmentAmount) || 0);
  const amount = Number(loan.amount) || 0;
  const commission = Number(loan.loanCost) || 0;
  const financed = loan.commissionFinanced && commission > 0;
  const interest = sumOfInstallments - amount - (financed ? commission : 0);
  return {
    sumOfInstallments,
    commission,
    interest,
    totalCost: interest + commission,
    totalToPay: sumOfInstallments + (financed ? 0 : commission),
  };
}
