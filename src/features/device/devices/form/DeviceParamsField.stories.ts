import DeviceParamsField from '@/features/device/devices/form/DeviceParamsField.vue';
import { paramRow } from '@/features/device/devices/form/deviceParams';
import type { Meta, StoryObj } from '@storybook/vue3-vite';

const meta = {
  title: 'Device/Form/DeviceParamsField',
  component: DeviceParamsField,
  args: { modelValue: [paramRow('Matryca', 'IPS'), paramRow('Złącza', 'HDMI\nDisplayPort')] },
} satisfies Meta<typeof DeviceParamsField>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Empty: Story = { args: { modelValue: [] } };
/** Powtórzona nazwa blokuje zapis formularza. */
export const Duplicate: Story = { args: { modelValue: [paramRow('Matryca', 'IPS'), paramRow('Matryca', 'VA')] } };
