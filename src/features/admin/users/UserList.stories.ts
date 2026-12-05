import UserList from '@/features/admin/users/UserList.vue';
import { mockAdminUsers } from '@/features/admin/_shared/storybook/fixtures';
import type { Meta, StoryObj } from '@storybook/vue3-vite';

const meta = {
  title: 'Admin/Users/UserList',
  component: UserList,
  args: { users: mockAdminUsers, loading: false, selectedId: 2 },
  decorators: [() => ({ template: '<div class="max-w-sm"><story /></div>' })],
} satisfies Meta<typeof UserList>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Aktywni, zaproszony (z datą zaproszenia) i wyłączony; wybrana Anna. */
export const Default: Story = {};

export const Loading: Story = { args: { users: [], loading: true, selectedId: null } };

export const Empty: Story = { args: { users: [], selectedId: null } };
