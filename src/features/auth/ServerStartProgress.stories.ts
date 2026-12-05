import ServerStartProgress from '@/features/auth/ServerStartProgress.vue';
import type { Meta, StoryObj } from '@storybook/vue3-vite';

const meta = {
  title: 'Auth/ServerStartProgress',
  component: ServerStartProgress,
  args: { phase: 'waiting_app', withLogin: true },
  argTypes: {
    phase: { control: 'select', options: ['checking', 'starting', 'waiting', 'waiting_app', 'logging_in'] },
  },
  decorators: [() => ({ template: '<div class="max-w-[400px]"><story /></div>' })],
} satisfies Meta<typeof ServerStartProgress>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Logowanie: serwer uruchomiony, czekamy na aplikację. */
export const WaitingForApp: Story = {};

export const Starting: Story = { args: { phase: 'starting' } };

/** Strona 503: bez kroku „Loguję”. */
export const ErrorPage: Story = { args: { phase: 'checking', withLogin: false } };
