import LogsMobileList from '@/features/admin/logs/components/LogsMobileList.vue';
import { mockLogRows } from '@/features/admin/_shared/storybook/fixtures';
import type { Meta, StoryObj } from '@storybook/vue3-vite';

const meta = {
  title: 'Admin/Logs/LogsMobileList',
  component: LogsMobileList,
  args: { rows: mockLogRows, history: true, searchable: true },
  decorators: [() => ({ template: '<div class="max-w-[390px] px-4"><story /></div>' })],
} satisfies Meta<typeof LogsMobileList>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Historia na telefonie: najnowsze na górze, 2 linie komunikatu, dotknięcie rozwija szczegóły. */
export const History: Story = {};

/** Podgląd na żywo: sama godzina, 1 linia, własny kontener przewijania. */
export const Live: Story = {
  args: { history: false, searchable: false, showDate: false, scrollHeight: '20rem' },
};

export const Empty: Story = { args: { rows: [] } };
