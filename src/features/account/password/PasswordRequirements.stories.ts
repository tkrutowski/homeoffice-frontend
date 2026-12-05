import PasswordRequirements from '@/features/account/password/PasswordRequirements.vue';
import type { Meta, StoryObj } from '@storybook/vue3-vite';

const meta = {
  title: 'Account/PasswordRequirements',
  component: PasswordRequirements,
  args: { password: 'abcdefg1', showErrors: false },
} satisfies Meta<typeof PasswordRequirements>;

export default meta;
type Story = StoryObj<typeof meta>;

/** W trakcie pisania: 8 znaków i cyfra spełnione, brak znaku specjalnego. */
export const Typing: Story = {};

/** Po próbie zapisu: niespełnione warunki na czerwono. */
export const AfterSubmit: Story = { args: { password: 'abc', showErrors: true } };

export const AllMet: Story = { args: { password: 'abcdefg1!' } };
