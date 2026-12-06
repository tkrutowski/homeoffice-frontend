import type { Bank } from '@/features/finance/banks/types';
import type { PaymentStatus } from '@/features/finance/payments/types';
import type { Purchase } from '@/features/finance/purchases/types';

export interface Loan {
  id: number;
  bank: Bank | null;
  idUser: number;
  name: string;
  amount: number;
  date: Date | null;
  loanNumber: string;
  accountNumber: string;
  firstPaymentDate: Date | null;
  numberOfInstallments: number;
  installmentAmount: number;
  loanStatus: PaymentStatus;
  loanCost: number; //prowizja itp
  /** Prowizja doliczona do kredytu (spłacana w ratach) - inaczej zapłacona osobno. */
  commissionFinanced: boolean;
  otherInfo: string;
  /** Oprocentowanie nominalne w procentach (np. 9.5), opcjonalne. */
  interestRate: number | null;
  interestRateType: InterestRateType | null;
  /** RRSO w procentach, opcjonalne. */
  rrso: number | null;
  /** Data wypłaty (bywa późniejsza niż data umowy), opcjonalna. */
  disbursementDate: Date | null;
  /** Koszt ubezpieczenia - liczony do całkowitego kosztu, opcjonalny. */
  insuranceCost: number | null;
  /** Ustawia backend: `BANK` = harmonogram wgrany z banku (raty mogą się różnić, z rozbiciem). */
  scheduleSource: ScheduleSource;
  installmentList: LoanInstallment[];
}

export type InterestRateType = 'FIXED' | 'VARIABLE';
export type ScheduleSource = 'CALCULATED' | 'BANK';
export interface LoanInstallment {
  idLoanInstallment: number;
  idLoan: number;
  installmentNumber: number;
  installmentAmountToPay: number;
  installmentAmountPaid: number;
  paymentDeadline: Date | null;
  paymentDate: Date | null;
  paymentStatus: PaymentStatus;
  /** Rata kapitałowa / odsetkowa i saldo PO racie - tylko w harmonogramie z banku. */
  principalAmount?: number | null;
  interestAmount?: number | null;
  balanceAfter?: number | null;
}

/**
 * Harmonogram z banku odczytany przez AI (POST /finance/loan/schedule/parse) - podgląd, nic nie zapisane.
 * Raty od 1 wg daty, saldo zawsze po racie; `warnings` po polsku, nie blokują zapisu.
 */
export interface ParsedLoanSchedule {
  installmentList: LoanInstallment[];
  loanAmount: number | null;
  interestRate: number | null;
  interestRateType: InterestRateType | null;
  rrso: number | null;
  disbursementDate: Date | null;
  /** Dokument podawał saldo sprzed raty (np. Inbank) - backend przeliczył na saldo po racie. */
  balanceBeforePayment: boolean;
  warnings: string[];
  /** Uwagi z odczytu (powtórzone wiersze, nieczytelne komórki) - nie zmieniają się po edycji rat. */
  notes: string[];
}

/** Podgląd/sugestia przed zamianą zakupów na kredyt — GET /finance/loan/from-purchases/draft. */
export interface LoanFromPurchasesDraft {
  suggestedAmount: number;
  suggestedName: string;
  suggestedDate: Date | null;
  purchases: Purchase[];
  warnings: string[];
}
