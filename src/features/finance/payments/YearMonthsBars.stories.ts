import YearMonthsBars from '@/features/finance/payments/YearMonthsBars.vue';
import { mockYearPayments } from '@/features/finance/_shared/storybook/fixtures';
import type { Meta, StoryObj } from '@storybook/vue3-vite';

const today = new Date();

/** „Rok w skrócie” w widoku Miesiąc - słupek = zapłacone / zaległe raty miesiąca. */
const meta = {
  title: 'Finance/Payments/YearMonthsBars',
  component: YearMonthsBars,
  args: {
    payments: mockYearPayments(today.getFullYear()),
    year: today.getFullYear(),
    month: today.getMonth(),
    canShowYear: true,
  },
  render: args => ({
    components: { YearMonthsBars },
    setup() {
      return { args };
    },
    template: '<div class="max-w-md"><YearMonthsBars v-bind="args" /></div>',
  }),
} satisfies Meta<typeof YearMonthsBars>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** Telefon - bez przełącznika na widok roku. */
export const WithoutYearLink: Story = { args: { canShowYear: false } };
