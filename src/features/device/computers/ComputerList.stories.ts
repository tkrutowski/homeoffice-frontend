import ComputerList from '@/features/device/computers/ComputerList.vue';
import { mockDesktopComputer, mockDevice, mockLaptopComputer } from '@/features/device/_shared/storybook/fixtures';
import type { Meta, StoryObj } from '@storybook/vue3-vite';

const meta = {
  title: 'Device/Computers/ComputerList',
  component: ComputerList,
  args: {
    computers: [mockDesktopComputer, mockLaptopComputer],
    selected: mockDesktopComputer,
    devicesById: new Map([[mockDevice.id, mockDevice]]),
    userName: () => 'Tomek',
    canAdd: true,
    onlyActive: true,
  },
} satisfies Meta<typeof ComputerList>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Empty: Story = { args: { computers: [], selected: null } };
