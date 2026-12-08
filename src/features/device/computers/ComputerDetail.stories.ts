import ComputerDetail from '@/features/device/computers/ComputerDetail.vue';
import { mockDesktopComputer, mockDevice, mockLaptopComputer } from '@/features/device/_shared/storybook/fixtures';
import type { Meta, StoryObj } from '@storybook/vue3-vite';

const meta = {
  title: 'Device/Computers/ComputerDetail',
  component: ComputerDetail,
  args: {
    computer: mockDesktopComputer,
    devicesById: new Map([[mockDevice.id, mockDevice]]),
    userName: 'Tomek',
    canWrite: true,
    canDelete: true,
    saving: false,
  },
} satisfies Meta<typeof ComputerDetail>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Desktop z samym procesorem - brakujące wymagane sloty są wyróżnione. */
export const Desktop: Story = {};
export const Laptop: Story = { args: { computer: mockLaptopComputer } };
export const ReadOnly: Story = { args: { canWrite: false, canDelete: false } };
