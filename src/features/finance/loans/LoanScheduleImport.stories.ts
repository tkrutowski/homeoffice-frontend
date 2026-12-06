import { ref } from 'vue';
import LoanScheduleImport from '@/features/finance/loans/LoanScheduleImport.vue';
import type { LoanInstallment } from '@/features/finance/loans/types';
import { PaymentStatus } from '@/features/finance/payments/types';
import type { Meta, StoryObj } from '@storybook/vue3-vite';

/** Raty z harmonogramu z banku: [termin, rata, kapitał, odsetki, saldo po racie]. */
function rows(data: [string, number, number, number, number][]): LoanInstallment[] {
  return data.map(([date, amount, principal, interest, balance], index) => ({
    idLoanInstallment: 0,
    idLoan: 0,
    installmentNumber: index + 1,
    installmentAmountToPay: amount,
    installmentAmountPaid: 0,
    paymentDeadline: new Date(date),
    paymentDate: null,
    paymentStatus: PaymentStatus.TO_PAY,
    principalAmount: principal,
    interestAmount: interest,
    balanceAfter: balance,
  }));
}

/** Końcówka harmonogramu z luką (brak raty z 15.10.2028 między zrzutami) - podpowiedź „Dodaj ratę”. */
const withGap = rows([
  ['2028-08-15', 964.28, 799.47, 164.81, 13260.33],
  ['2028-09-15', 964.28, 808.83, 155.45, 12451.5],
  ['2028-11-15', 964.28, 827.97, 136.31, 10800.5],
  ['2028-12-15', 964.28, 841.75, 122.53, 9958.75],
]);

/** Ostatnie raty spłacające całość - kontrole w porządku. */
const complete = rows([
  ['2029-09-15', 964.28, 930.42, 33.86, 1950.57],
  ['2029-10-15', 964.28, 942.09, 22.19, 1008.48],
  ['2029-11-15', 1020.34, 1008.48, 11.86, 0],
]);

/**
 * Import harmonogramu z banku (formularz kredytu, okno „Zaktualizuj harmonogram”): pliki / tekst → odczyt przez AI →
 * podgląd z kontrolami liczonymi w przeglądarce. W Storybooku bez backendu - historie startują od odczytanego podglądu.
 */
const meta = {
  title: 'Finance/Loans/LoanScheduleImport',
  component: LoanScheduleImport,
  args: { modelValue: withGap, expectedPrincipal: null },
  render: args => ({
    components: { LoanScheduleImport },
    setup() {
      const installments = ref<LoanInstallment[]>(args.modelValue);
      return { args, installments };
    },
    template:
      '<div class="max-w-4xl"><LoanScheduleImport v-model="installments" :expected-principal="args.expectedPrincipal" /></div>',
  }),
} satisfies Meta<typeof LoanScheduleImport>;

export default meta;
type Story = StoryObj<typeof meta>;

export const MissingInstallment: Story = {};

export const ChecksPassed: Story = { args: { modelValue: complete } };

export const Empty: Story = { args: { modelValue: [] } };
