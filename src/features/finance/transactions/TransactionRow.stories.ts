import TransactionRow from '@/features/finance/transactions/TransactionRow.vue';
import { mockTransactions } from '@/features/finance/_shared/storybook/fixtures';
import { setupFinanceStorybookStores } from '@/stories/utils/financeStorybook';
import type { Meta, StoryObj } from '@storybook/vue3-vite';

/** Wiersz transakcji: ikona kategorii, firma, „kartą kredytową”, etykiety, kwota ze znakiem. */
const meta = {
  title: 'Finance/Transactions/TransactionRow',
  component: TransactionRow,
  args: { transaction: mockTransactions[0], compact: false },
  render: args => ({
    components: { TransactionRow },
    setup() {
      setupFinanceStorybookStores();
      return { args, list: mockTransactions };
    },
    template: `
      <ul class="m-0 max-w-3xl list-none overflow-hidden rounded-2xl border border-surface-200 bg-surface-0 p-0 dark:border-surface-700 dark:bg-surface-900">
        <li v-for="t in list" :key="t.id" class="border-t border-surface-100 first:border-t-0 dark:border-surface-800">
          <TransactionRow :transaction="t" :compact="args.compact" />
        </li>
      </ul>
    `,
  }),
} satisfies Meta<typeof TransactionRow>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Desktop: Story = {};

export const Phone: Story = {
  args: { compact: true },
  parameters: { viewport: { defaultViewport: 'mobile1' } },
};
