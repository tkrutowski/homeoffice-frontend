import { ref } from 'vue';
import FinancePersonPills from '@/features/finance/_shared/FinancePersonPills.vue';
import type { Meta, StoryObj } from '@storybook/vue3-vite';

/** Wybór osoby przy uprawnieniach *_READ_ALL. */
const meta = {
  title: 'Finance/Shared/FinancePersonPills',
  component: FinancePersonPills,
  args: {
    options: [
      { id: 1, label: 'Tomek' },
      { id: 2, label: 'Ania' },
      { id: 0, label: 'Wszyscy' },
    ],
    selected: 1,
  },
  render: args => ({
    components: { FinancePersonPills },
    setup() {
      const selected = ref(args.selected);
      return { args, selected };
    },
    template: '<FinancePersonPills :options="args.options" :selected="selected" @select="id => (selected = id)" />',
  }),
} satisfies Meta<typeof FinancePersonPills>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
