import MonthSummaryTiles from '@/features/finance/payments/MonthSummaryTiles.vue';
import { collectMonthInstallments, summarizeMonthInstallments } from '@/features/finance/payments/monthPayments';
import { mockYearPayments } from '@/features/finance/_shared/storybook/fixtures';
import type { Meta, StoryObj } from '@storybook/vue3-vite';

const today = new Date();
const summary = summarizeMonthInstallments(
  collectMonthInstallments(mockYearPayments(today.getFullYear()), today.getFullYear(), today.getMonth())
);

/** Kafelki miesiąca - Tablica i Płatności. */
const meta = {
  title: 'Finance/Payments/MonthSummaryTiles',
  component: MonthSummaryTiles,
  args: { summary, loading: false },
} satisfies Meta<typeof MonthSummaryTiles>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Loading: Story = { args: { loading: true } };

export const AllPaid: Story = {
  args: {
    summary: { ...summary, toPayCount: 0, toPayAmount: 0, overdueCount: 0, overdueAmount: 0, next: null },
  },
};
