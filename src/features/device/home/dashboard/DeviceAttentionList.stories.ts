import DeviceAttentionList from '@/features/device/home/dashboard/DeviceAttentionList.vue';
import { mockComputerAlerts, mockDataGaps, mockExpiring } from '@/features/device/_shared/storybook/fixtures';
import type { Meta, StoryObj } from '@storybook/vue3-vite';

const meta = {
  title: 'Device/DeviceAttentionList',
  component: DeviceAttentionList,
  args: { expiring: mockExpiring, computerAlerts: mockComputerAlerts, dataGaps: mockDataGaps, loading: false },
} satisfies Meta<typeof DeviceAttentionList>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Empty: Story = { args: { expiring: [], computerAlerts: [], dataGaps: [] } };
