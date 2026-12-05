import UserDetail from '@/features/admin/users/UserDetail.vue';
import { mockAdminUsers } from '@/features/admin/_shared/storybook/fixtures';
import { setupAdminStorybookStores } from '@/stories/utils/adminStorybook';
import type { Meta, StoryObj } from '@storybook/vue3-vite';

const meta = {
  title: 'Admin/Users/UserDetail',
  component: UserDetail,
  args: { user: mockAdminUsers[1]!, isSelf: false },
  render: args => ({
    components: { UserDetail },
    setup() {
      setupAdminStorybookStores();
      return { args };
    },
    template: '<UserDetail v-bind="args" />',
  }),
} satisfies Meta<typeof UserDetail>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Aktywne konto: dostęp, logowanie (Google, klucze), uprawnienia z różnymi poziomami. */
export const Active: Story = {};

/** Zaproszony: ramka z datami zaproszenia i „Wyślij zaproszenie ponownie”, bez uprawnień. */
export const Invited: Story = { args: { user: mockAdminUsers[2]! } };

/** Własne konto: przełączniki dostępu i rola Administratora zablokowane. */
export const Self: Story = { args: { user: mockAdminUsers[0]!, isSelf: true } };
