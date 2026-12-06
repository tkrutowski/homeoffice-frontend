import PurchaseSelectionBar from '@/features/finance/purchases/PurchaseSelectionBar.vue';
import type { Meta, StoryObj } from '@storybook/vue3-vite';

/** Pasek zaznaczonych otwartych zakupów: spłacone / zamień na kredyt. */
const meta = {
  title: 'Finance/Purchases/PurchaseSelectionBar',
  component: PurchaseSelectionBar,
  args: { count: 3, amount: 1284.5 },
} satisfies Meta<typeof PurchaseSelectionBar>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Single: Story = { args: { count: 1, amount: 245.5 } };
