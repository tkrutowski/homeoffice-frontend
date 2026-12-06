import PaymentsYearGrid from '@/features/finance/payments/PaymentsYearGrid.vue';
import { mockYearPayments } from '@/features/finance/_shared/storybook/fixtures';
import { setupFinanceStorybookStores } from '@/stories/utils/financeStorybook';
import type { Meta, StoryObj } from '@storybook/vue3-vite';

const year = new Date().getFullYear();

/** Płatności - widok „Rok”: siatka 12 miesięcy, kolor komórki = stan raty. */
const meta = {
  title: 'Finance/Payments/PaymentsYearGrid',
  component: PaymentsYearGrid,
  args: { payments: mockYearPayments(year), year, grouped: true, canPay: () => true },
  render: args => ({
    components: { PaymentsYearGrid },
    setup() {
      setupFinanceStorybookStores();
      return { args };
    },
    template: '<PaymentsYearGrid v-bind="args" />',
  }),
} satisfies Meta<typeof PaymentsYearGrid>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Grouped: Story = {};

export const Flat: Story = { args: { grouped: false } };

export const PreviousYear: Story = { args: { year: year - 1, payments: mockYearPayments(year - 1) } };
