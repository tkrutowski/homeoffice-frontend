import MonthInstallmentList from '@/features/finance/payments/MonthInstallmentList.vue';
import { collectMonthInstallments, groupMonthInstallments } from '@/features/finance/payments/monthPayments';
import { mockYearPayments } from '@/features/finance/_shared/storybook/fixtures';
import { setupFinanceStorybookStores } from '@/stories/utils/financeStorybook';
import type { Meta, StoryObj } from '@storybook/vue3-vite';

const today = new Date();
const groups = groupMonthInstallments(
  collectMonthInstallments(mockYearPayments(today.getFullYear()), today.getFullYear(), today.getMonth())
);

/** Raty miesiąca w grupach Po terminie / Do zapłaty / Opłacone. */
const meta = {
  title: 'Finance/Payments/MonthInstallmentList',
  component: MonthInstallmentList,
  args: { groups, canPay: () => true },
  render: args => ({
    components: { MonthInstallmentList },
    setup() {
      setupFinanceStorybookStores();
      return { args };
    },
    template: '<div class="max-w-3xl"><MonthInstallmentList v-bind="args" /></div>',
  }),
} satisfies Meta<typeof MonthInstallmentList>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** Bez uprawnień zapisu - bez „Zapłać” i zmiany statusu. */
export const ReadOnly: Story = { args: { canPay: () => false } };

export const Empty: Story = { args: { groups: [] } };
