import ModuleCard from '@/features/home/ModuleCard.vue';
import ModuleCardAction from '@/features/home/ModuleCardAction.vue';
import type { Meta, StoryObj } from '@storybook/vue3-vite';

const meta = {
  title: 'Home/ModuleCard',
  component: ModuleCard,
  args: { icon: 'pi-desktop', title: 'Urządzenia', subtitle: 'Sprzęt w domu', to: { name: 'DevicesHome' } },
  render: args => ({
    components: { ModuleCard, ModuleCardAction },
    setup: () => ({ args }),
    template: `
      <div class="max-w-[400px]">
        <ModuleCard v-bind="args">
          <p class="m-0 text-sm text-surface-700 dark:text-surface-300">Treść karty - dane z zapytań modułu.</p>
          <template #actions>
            <ModuleCardAction primary icon="pi-plus" label="Urządzenie" :to="{ name: 'DevicesHome' }" />
            <ModuleCardAction label="Komputery" :to="{ name: 'DevicesHome' }" />
          </template>
        </ModuleCard>
      </div>`,
  }),
} satisfies Meta<typeof ModuleCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** Brak dostępu do modułu: przyciemniona, bez treści i akcji. */
export const Locked: Story = { args: { locked: true } };
