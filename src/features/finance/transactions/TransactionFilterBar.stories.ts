import { ref } from 'vue';
import TransactionFilterBar from '@/features/finance/transactions/TransactionFilterBar.vue';
import { useBankTransactionFilters } from '@/features/finance/transactions/useBankTransactionFilters';
import { mockTransactions } from '@/features/finance/_shared/storybook/fixtures';
import { setupFinanceStorybookStores } from '@/stories/utils/financeStorybook';
import type { Meta, StoryObj } from '@storybook/vue3-vite';

/** Filtry Transakcji (Lista i Analiza); pod paskiem liczba transakcji po filtrach. */
type FilterBarStoryArgs = { compact: boolean; showSearch?: boolean };

const meta = {
  title: 'Finance/Transactions/TransactionFilterBar',
  render: args => ({
    components: { TransactionFilterBar },
    setup() {
      setupFinanceStorybookStores();
      const filters = useBankTransactionFilters(ref(mockTransactions));
      filters.initPeopleFilter();
      return { args, filters };
    },
    template: `
      <div class="flex w-full max-w-5xl flex-col gap-3">
        <TransactionFilterBar :filters="filters" :compact="args.compact" :show-search="args.showSearch ?? true" />
        <p class="m-0 text-sm text-surface-600 dark:text-surface-400">
          Transakcji: {{ filters.filteredTransactions.value.length }} z ${mockTransactions.length}
        </p>
      </div>
    `,
  }),
} satisfies Meta<FilterBarStoryArgs>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Desktop: Story = { args: { compact: false } };

/** Analiza - bez pola wyszukiwania. */
export const WithoutSearch: Story = { args: { compact: false, showSearch: false } };

/** Telefon - wyszukiwanie + „Filtry · N” w arkuszu. */
export const Phone: Story = { args: { compact: true } };
