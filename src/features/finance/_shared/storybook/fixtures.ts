import type { Bank } from '@/features/finance/banks/types';
import { CardType, type Card } from '@/features/finance/cards/types';
import type { Fee } from '@/features/finance/fees/types';
import type { Loan } from '@/features/finance/loans/types';
import type { Payment } from '@/features/finance/payments/types';
import { PaymentStatus } from '@/features/finance/payments/types';
import type { Purchase } from '@/features/finance/purchases/types';
import type { BankTransaction, TransactionCategoryDto } from '@/features/finance/transactions/types';
import { TransactionType } from '@/features/finance/transactions/types';
import type { FlowBucketData } from '@/features/finance/transactions/dashboardTypes';
import type { Installment } from '@/features/finance/payments/types';
import type { Firm } from '@/types/Firm';

export const mockBank: Bank = {
  id: 1,
  name: 'mBank',
  address: { id: 1, city: 'Warszawa', street: 'Prosta 1', zip: '00-001' },
  phone: '500100200',
  phone2: '',
  fax: '',
  mail: 'kontakt@mbank.pl',
  www: 'https://www.mbank.pl',
  otherInfo: '',
};

export const mockCard: Card = {
  id: 10,
  idBank: 1,
  idUser: 1,
  name: 'Visa Gold',
  activationDate: new Date('2024-01-15'),
  limit: 8000,
  cardType: CardType.CREDIT,
  repaymentDay: 10,
  expirationDate: new Date('2028-12-31'),
  otherInfo: '',
  activeStatus: 'ACTIVE',
  cardNumber: '**** 4242',
  closingDay: 25,
  imageUrl: '',
  multi: false,
};

export const mockLoan: Loan = {
  id: 100,
  bank: mockBank,
  idUser: 1,
  name: 'Kredyt hipoteczny',
  amount: 350000,
  date: new Date('2022-06-01'),
  loanNumber: 'LOAN-100',
  accountNumber: '12 3456 7890 1234 5678 9012 3456',
  firstPaymentDate: new Date('2022-07-01'),
  numberOfInstallments: 360,
  installmentAmount: 2100,
  loanStatus: PaymentStatus.TO_PAY,
  loanCost: 12000,
  commissionFinanced: false,
  otherInfo: '',
  interestRate: 7.25,
  interestRateType: 'VARIABLE',
  rrso: null,
  disbursementDate: null,
  insuranceCost: null,
  scheduleSource: 'CALCULATED',
  installmentList: [
    {
      idLoanInstallment: 1,
      idLoan: 100,
      installmentNumber: 1,
      installmentAmountToPay: 2100,
      installmentAmountPaid: 0,
      paymentDeadline: new Date('2026-08-01'),
      paymentDate: null,
      paymentStatus: PaymentStatus.TO_PAY,
    },
  ],
};

export const mockFee: Fee = {
  id: 200,
  firm: {
    id: 5,
    name: 'Orange',
    phone: '',
    phone2: '',
    fax: '',
    mail: '',
    www: '',
    otherInfo: '',
    address: { id: 1, city: 'Warszawa', street: 'Testowa 1', zip: '00-001' },
  },
  idUser: 1,
  name: 'Internet',
  feeNumber: 'FEE-200',
  date: new Date('2026-01-01'),
  feeFrequency: { name: 'MONTHLY', viewName: 'Miesięcznie', frequencyNumber: 1 },
  numberOfPayments: 12,
  amount: 79.99,
  firstPaymentDate: new Date('2026-01-10'),
  accountNumber: '',
  feeStatus: PaymentStatus.TO_PAY,
  otherInfo: '',
  installmentList: [
    {
      idFeeInstallment: 1,
      idFee: 200,
      installmentAmountToPay: 79.99,
      installmentAmountPaid: 0,
      paymentDeadline: new Date('2026-08-10'),
      paymentDate: null,
      paymentStatus: PaymentStatus.TO_PAY,
    },
  ],
};

export const mockPayment: Payment = {
  id: 300,
  idUser: 1,
  name: 'Kredyt hipoteczny',
  paymentDay: 1,
  paymentType: 'LOAN',
  paymentStatus: PaymentStatus.TO_PAY,
  installments: mockLoan.installmentList,
  idIssuer: 100,
};

export const mockPurchase: Purchase = {
  id: 400,
  idCard: 10,
  idFirm: 5,
  idUser: 1,
  name: 'Zakupy spożywcze',
  purchaseDate: new Date('2026-07-20'),
  amount: 245.5,
  paymentDeadline: new Date('2026-08-10'),
  paymentDate: null,
  otherInfo: 'Biedronka',
  paymentStatus: PaymentStatus.TO_PAY,
  idLoan: null,
  idLoanInstallment: null,
  idFeeInstallment: null,
};

/** Zakup reprezentujący ratę kredytu zapłaconą kartą (backend 6.14.0). */
export const mockLoanInstallmentPurchase: Purchase = {
  ...mockPurchase,
  id: 401,
  idFirm: 0,
  name: 'Samochód: rata nr 3',
  amount: 2100,
  otherInfo: '',
  idLoanInstallment: 3,
};

/** Zakup reprezentujący ratę opłaty zapłaconą kartą (backend 6.15.0). */
export const mockFeeInstallmentPurchase: Purchase = {
  ...mockPurchase,
  id: 402,
  name: 'Opłata za Internet',
  amount: 79.99,
  otherInfo: '',
  idFeeInstallment: 7,
};

export const mockCategory: TransactionCategoryDto = {
  id: 1,
  name: 'Jedzenie',
  type: 'EXPENSE',
  icon: 'pi pi-shopping-cart',
  color: '#ef4444',
};

// --- Płatności całego roku (Płatności, Tablica) ---

/**
 * Płatności jednej osoby w roku `year`: raty przed `today` opłacone (jedna po terminie),
 * w bieżącym miesiącu jedna zaległa i reszta do zapłaty, dalej do zapłaty.
 */
export function mockYearPayments(year: number, today: Date = new Date()): Payment[] {
  const currentMonth = today.getFullYear() === year ? today.getMonth() : year < today.getFullYear() ? 12 : -1;

  function installments(
    kind: 'LOAN' | 'FEE',
    idPayment: number,
    day: number,
    amount: number,
    months: number[],
    options: { lateMonth?: number; unpaidCurrent?: boolean } = {}
  ): Installment[] {
    return months.map((month, i) => {
      const deadline = new Date(year, month, day);
      const paid = month < currentMonth || (month === currentMonth && !options.unpaidCurrent && deadline < today);
      const paidDay = month === options.lateMonth ? day + 6 : day - 1;
      const common = {
        installmentAmountToPay: amount,
        installmentAmountPaid: paid ? amount : 0,
        paymentDeadline: deadline,
        paymentDate: paid ? new Date(year, month, paidDay) : null,
        paymentStatus: paid ? PaymentStatus.PAID : PaymentStatus.TO_PAY,
      };
      return kind === 'LOAN'
        ? { ...common, idLoanInstallment: idPayment * 100 + i, idLoan: idPayment, installmentNumber: i + 1 }
        : { ...common, idFeeInstallment: idPayment * 100 + i, idFee: idPayment };
    });
  }

  const allMonths = Array.from({ length: 12 }, (_, m) => m);
  return [
    {
      id: 301,
      idUser: 1,
      name: 'Kredyt hipoteczny',
      paymentDay: 1,
      paymentType: 'LOAN',
      paymentStatus: PaymentStatus.TO_PAY,
      idIssuer: mockBank.id,
      installments: installments('LOAN', 301, 1, 2100, allMonths, { unpaidCurrent: true }),
    },
    {
      id: 302,
      idUser: 1,
      name: 'Samochód',
      paymentDay: 15,
      paymentType: 'LOAN',
      paymentStatus: PaymentStatus.TO_PAY,
      idIssuer: mockBank.id,
      installments: installments('LOAN', 302, 15, 1250, allMonths, { lateMonth: 2 }),
    },
    {
      id: 303,
      idUser: 1,
      name: 'Internet',
      paymentDay: 3,
      paymentType: 'FEE',
      paymentStatus: PaymentStatus.TO_PAY,
      idIssuer: 5,
      installments: installments('FEE', 303, 3, 79.99, allMonths),
    },
    {
      id: 304,
      idUser: 1,
      name: 'Ubezpieczenie domu',
      paymentDay: 25,
      paymentType: 'FEE',
      paymentStatus: PaymentStatus.TO_PAY,
      idIssuer: 5,
      installments: installments('FEE', 304, 25, 420, [0, 3, 6, 9]),
    },
  ];
}

// --- Transakcje ---

export const mockCategories: TransactionCategoryDto[] = [
  mockCategory,
  { id: 2, name: 'Transport', type: 'EXPENSE', icon: 'pi pi-car', color: '#3b82f6' },
  { id: 3, name: 'Rachunki', type: 'EXPENSE', icon: 'pi pi-bolt', color: '#f59e0b' },
  { id: 4, name: 'Wynagrodzenie', type: 'INCOME', icon: 'pi pi-briefcase', color: '#10b981' },
];

export const mockTransactionLabels = [
  { id: 1, name: 'spożywcze' },
  { id: 2, name: 'dom' },
];

const firm = (id: number, name: string): Firm => ({
  id,
  name,
  phone: '',
  phone2: '',
  fax: '',
  mail: '',
  www: '',
  otherInfo: '',
  address: { id, city: 'Warszawa', street: 'Testowa 1', zip: '00-001' },
});

export const mockFirms: Firm[] = [
  firm(5, 'Orange'),
  firm(6, 'Biedronka'),
  firm(7, 'Orlen'),
  firm(8, 'Pracodawca sp. z o.o.'),
];

const tx = (
  id: number,
  date: string,
  amount: string,
  idFirm: number,
  categoryId: number | null,
  description: string,
  extra: Partial<BankTransaction> = {}
): BankTransaction => ({
  id,
  idFirm,
  idUser: 1,
  purchaseId: null,
  description,
  transactionDate: date,
  amount,
  transactionType: Number(amount) > 0 ? TransactionType.TRANSFER_IN : TransactionType.CARD_PAYMENT,
  transactionCategory: mockCategories.find(c => c.id === categoryId) ?? null,
  transactionLabel: [],
  boughtOnCredit: false,
  ...extra,
});

/** Transakcje lipca 2026 - klucz `financeKeys.transactions.between('2026-07-01', '2026-07-31')`. */
export const mockTransactions: BankTransaction[] = [
  tx(501, '2026-07-28', '-189.40', 7, 2, 'Tankowanie'),
  tx(502, '2026-07-20', '-245.50', 6, 1, 'Zakupy tygodniowe', {
    purchaseId: 400,
    boughtOnCredit: true,
    transactionLabel: [mockTransactionLabels[0]],
  }),
  tx(503, '2026-07-20', '-79.99', 5, 3, 'Internet - lipiec', { transactionLabel: [mockTransactionLabels[1]] }),
  tx(504, '2026-07-10', '8450.00', 8, 4, 'Wynagrodzenie za czerwiec'),
  tx(505, '2026-07-04', '-62.15', 6, 1, 'Pieczywo i owoce', { transactionLabel: [mockTransactionLabels[0]] }),
  tx(506, '2026-07-02', '-35.00', 7, null, 'Myjnia'),
];

/** Dane wykresu „Przychody i wydatki” - rok w miesiącach. */
export const mockFlowData: FlowBucketData = (() => {
  const labels = ['sty', 'lut', 'mar', 'kwi', 'maj', 'cze', 'lip', 'sie', 'wrz', 'paź', 'lis', 'gru'];
  const income = [8450, 8450, 9120, 8450, 8450, 11200, 8450, 8450, 8450, 8900, 8450, 12600];
  const expenses = [6120, 5480, 7340, 6890, 9210, 6050, 7480, 8920, 5730, 6310, 7040, 10450];
  let running = 0;
  return { labels, income, expenses, cumulative: labels.map((_, i) => (running += income[i] - expenses[i])) };
})();
