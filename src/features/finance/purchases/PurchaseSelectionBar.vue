<script setup lang="ts">
  import { ref } from 'vue';
  import Menu from 'primevue/menu';
  import { UtilsService } from '@/service/UtilsService';

  /**
   * Pływający pasek akcji dla zaznaczonych zakupów: liczba i suma, Odznacz / Zamień na kredyt / Oznacz jako spłacone.
   * Na telefonie nad dolną nawigacją; „Odznacz” i „Zamień na kredyt” w menu „⋮”. Stałe ciemne tło w obu motywach.
   */
  defineProps<{ count: number; amount: number }>();
  const emit = defineEmits<{ (e: 'clear'): void; (e: 'convert'): void; (e: 'markPaid'): void }>();

  const menu = ref<InstanceType<typeof Menu> | null>(null);
  const menuItems = [
    { label: 'Zamień na kredyt', icon: 'pi pi-sync', command: () => emit('convert') },
    { label: 'Odznacz', icon: 'pi pi-times', command: () => emit('clear') },
  ];
</script>

<template>
  <Transition
    enter-from-class="translate-y-4 opacity-0"
    leave-to-class="translate-y-4 opacity-0"
    enter-active-class="transition duration-150"
    leave-active-class="transition duration-150"
  >
    <div
      v-if="count > 0"
      role="region"
      aria-label="Zaznaczone zakupy"
      class="fixed inset-x-3 bottom-[calc(5.25rem+env(safe-area-inset-bottom))] z-40 flex items-center gap-2 rounded-2xl bg-surface-900 py-2 pl-4 pr-2 text-surface-0 shadow-xl md:inset-x-auto md:bottom-6 md:left-1/2 md:-translate-x-1/2 md:gap-3 dark:bg-surface-0 dark:text-surface-900"
    >
      <span class="flex-1 text-sm md:flex-none">
        Zaznaczono <b>{{ count }}</b> · <b class="tabular-nums">{{ UtilsService.formatCurrency(amount) }}</b>
      </span>
      <button
        type="button"
        class="hidden rounded-lg border border-surface-500 px-3 py-1.5 text-sm md:block"
        @click="emit('clear')"
      >
        Odznacz
      </button>
      <button
        type="button"
        class="hidden rounded-lg border border-surface-400 px-3 py-1.5 text-sm font-semibold md:block"
        @click="emit('convert')"
      >
        Zamień na kredyt
      </button>
      <button
        type="button"
        class="flex h-11 w-11 items-center justify-center rounded-lg border border-surface-500 md:hidden"
        aria-label="Więcej akcji"
        aria-haspopup="true"
        @click="menu?.toggle($event)"
      >
        <i class="pi pi-ellipsis-v" aria-hidden="true" />
      </button>
      <Menu ref="menu" :model="menuItems" popup />
      <Button label="Oznacz jako spłacone" class="hidden md:inline-flex" @click="emit('markPaid')" />
      <Button label="Spłacone" class="h-11 md:hidden" @click="emit('markPaid')" />
    </div>
  </Transition>
</template>
