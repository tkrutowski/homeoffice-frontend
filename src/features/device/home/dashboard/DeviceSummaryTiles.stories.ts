import DeviceSummaryTiles from '@/features/device/home/dashboard/DeviceSummaryTiles.vue';
import { mockSummary } from '@/features/device/_shared/storybook/fixtures';
import type { Meta, StoryObj } from '@storybook/vue3-vite';

const meta = {
  title: 'Device/DeviceSummaryTiles',
  component: DeviceSummaryTiles,
  args: { summary: mockSummary, loading: false },
} satisfies Meta<typeof DeviceSummaryTiles>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Loading: Story = { args: { loading: true } };
