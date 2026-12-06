import type { Loan } from '@/features/finance/loans/types';

export interface LoanCostBreakdown {
  /** Suma rat: z harmonogramu banku albo liczba rat × kwota raty. */
  sumOfInstallments: number;
  commission: number;
  /** Odsetki (bez prowizji): suma rat odsetkowych z harmonogramu banku albo wyliczone ze wzoru. */
  interest: number;
  /** Odsetki z rat odsetkowych harmonogramu (nie ze wzoru). */
  interestFromSchedule: boolean;
  insurance: number;
  /** Odsetki + prowizja + ubezpieczenie. */
  totalCost: number;
  /** Raty + prowizja zapłacona osobno + ubezpieczenie. */
  totalToPay: number;
}

type LoanCostInput = Pick<
  Loan,
  'amount' | 'loanCost' | 'commissionFinanced' | 'numberOfInstallments' | 'installmentAmount' | 'installmentList'
> &
  Partial<Pick<Loan, 'scheduleSource' | 'insuranceCost'>>;

const round2 = (value: number) => Math.round(value * 100) / 100;

/**
 * Koszt kredytu. `amount` = całkowita kwota kredytu z umowy (wypłacona). Prowizja w ratach (`commissionFinanced`)
 * siedzi w sumie rat: odsetki = raty − kwota − prowizja; zapłacona osobno: odsetki = raty − kwota, a do zapłaty
 * dochodzi prowizja. Harmonogram z banku (`scheduleSource` BANK): suma rat z rat, a odsetki = suma rat odsetkowych,
 * gdy każda rata ma rozbicie. Ubezpieczenie (opcjonalne) traktujemy jak płacone osobno.
 */
export function loanCostBreakdown(loan: LoanCostInput): LoanCostBreakdown {
  const fromBank = loan.scheduleSource === 'BANK' && loan.installmentList.length > 0;
  const sumOfInstallments = fromBank
    ? round2(loan.installmentList.reduce((sum, i) => sum + (Number(i.installmentAmountToPay) || 0), 0))
    : (Number(loan.numberOfInstallments) || 0) * (Number(loan.installmentAmount) || 0);
  const amount = Number(loan.amount) || 0;
  const commission = Number(loan.loanCost) || 0;
  const insurance = Number(loan.insuranceCost) || 0;
  const financed = loan.commissionFinanced && commission > 0;
  const interestFromSchedule =
    fromBank && loan.installmentList.every(i => i.interestAmount !== null && i.interestAmount !== undefined);
  const interest = interestFromSchedule
    ? round2(loan.installmentList.reduce((sum, i) => sum + (Number(i.interestAmount) || 0), 0))
    : sumOfInstallments - amount - (financed ? commission : 0);
  return {
    sumOfInstallments,
    commission,
    interest,
    interestFromSchedule,
    insurance,
    totalCost: interest + commission + insurance,
    totalToPay: sumOfInstallments + (financed ? 0 : commission) + insurance,
  };
}
