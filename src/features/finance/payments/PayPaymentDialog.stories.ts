import { ref } from 'vue';
import PayPaymentDialog from '@/features/finance/payments/PayPaymentDialog.vue';
import type { Meta, StoryObj } from '@storybook/vue3-vite';
import { mockCard } from '@/features/finance/_shared/storybook/fixtures';

const meta = {
  title: 'Finance/Payments/PayPaymentDialog',
  component: PayPaymentDialog,
  args: {
    date: new Date('2026-08-01'),
    deadline: new Date('2026-08-01'),
    subtitle: 'Kredyt hipoteczny · termin 1 sierpnia 2026',
    amount: 2100,
    isEdit: false,
  },
  render: args => ({
    components: { PayPaymentDialog },
    setup() {
      return { args, visible: ref(true) };
    },
    template:
      '<Button label="Otwórz" @click="visible = true" /><PayPaymentDialog v-bind="args" v-model:visible="visible" @save="visible = false" @cancel="visible = false" />',
  }),
} satisfies Meta<typeof PayPaymentDialog>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Edit: Story = {
  args: {
    isEdit: true,
    amount: 1500,
  },
};

export const LoanInstallmentWithCard: Story = {
  args: {
    amount: 2100,
    allowCard: true,
    cards: [mockCard],
  },
};
