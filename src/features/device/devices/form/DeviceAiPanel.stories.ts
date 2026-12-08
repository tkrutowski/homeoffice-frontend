import DeviceAiPanel from '@/features/device/devices/form/DeviceAiPanel.vue';
import { mockDevice } from '@/features/device/_shared/storybook/fixtures';
import type { Meta, StoryObj } from '@storybook/vue3-vite';

const meta = {
  title: 'Device/Form/DeviceAiPanel',
  component: DeviceAiPanel,
  args: { device: mockDevice, params: [], isNew: true, knownTypes: [], knownFirms: [], open: true, paramsOnly: false },
} satisfies Meta<typeof DeviceAiPanel>;

export default meta;
type Story = StoryObj<typeof meta>;

export const New: Story = {};
export const EditParamsOnly: Story = { args: { isNew: false, paramsOnly: true } };
export const Collapsed: Story = { args: { isNew: false, open: false } };
