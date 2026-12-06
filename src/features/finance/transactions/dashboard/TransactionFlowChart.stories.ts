import { ref } from 'vue';
import TransactionFlowChart from '@/features/finance/transactions/dashboard/TransactionFlowChart.vue';
import { mockFlowData } from '@/features/finance/_shared/storybook/fixtures';
import type { ChartGranularity } from '@/features/finance/transactions/dashboardTypes';
import type { Meta, StoryObj } from '@storybook/vue3-vite';

/** Analiza: przychody i wydatki w czasie; bilans i bilans narastająco w podpowiedzi słupka. */
const meta = {
  title: 'Finance/Transactions/TransactionFlowChart',
  component: TransactionFlowChart,
  args: { data: mockFlowData, loading: false, granularity: 'month' },
  render: args => ({
    components: { TransactionFlowChart },
    setup() {
      const granularity = ref<ChartGranularity>(args.granularity);
      return { args, granularity };
    },
    template:
      '<div class="flex h-96 max-w-4xl"><TransactionFlowChart v-bind="args" v-model:granularity="granularity" class="flex-1" /></div>',
  }),
} satisfies Meta<typeof TransactionFlowChart>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Year: Story = {};

export const Loading: Story = { args: { loading: true } };

export const Empty: Story = {
  args: {
    data: {
      labels: mockFlowData.labels,
      income: Array(12).fill(0),
      expenses: Array(12).fill(0),
      cumulative: Array(12).fill(0),
    },
  },
};
