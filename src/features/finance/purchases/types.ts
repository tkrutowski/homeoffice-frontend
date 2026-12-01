import type { PaymentStatus } from '@/features/finance/payments/types';

export type PurchaseAddOrigin = 'current' | 'all' | null;

export type PurchaseAddContext = {
  origin: PurchaseAddOrigin;
  currentListUserId: number | null;
};

export function defaultPurchaseAddContext(): PurchaseAddContext {
  return {
    origin: null,
    currentListUserId: null,
  };
}

export interface Purchase {
  id: number;
  idCard: number;
  idFirm: number;
  idUser: number;
  name: string;
  purchaseDate: Date | null;
  amount: number;
  paymentDeadline: Date | null;
  paymentDate: Date | null;
  otherInfo: string;
  paymentStatus: PaymentStatus;
  /** null = zwykły zakup; liczba = wchłonięty przez kredyt o tym id (zamiana zakupów na kredyt). */
  idLoan: number | null;
  /** Tylko do odczytu: zakup reprezentujący ratę kredytu zapłaconą kartą (id raty). Cofnięcie płatności w widoku kredytu. */
  idLoanInstallment: number | null;
  /** Tylko do odczytu: zakup reprezentujący ratę opłaty zapłaconą kartą (id raty). Cofnięcie płatności w widoku opłaty. */
  idFeeInstallment: number | null;
}
