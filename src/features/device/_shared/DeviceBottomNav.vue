<script setup lang="ts">
  import { useDeviceSection, useDeviceSectionLinks } from '@/features/device/_shared/useDeviceSection';

  /** Dolna nawigacja Urządzeń na telefonie (< md): sekcje i „Więcej”. */
  const emit = defineEmits<{ (e: 'more'): void }>();

  const items = useDeviceSectionLinks();
  const active = useDeviceSection();

  const itemClass = (isActive: boolean) =>
    isActive
      ? 'text-primary font-semibold'
      : 'text-surface-600 dark:text-surface-400 font-medium hover:text-surface-900 dark:hover:text-surface-0';
  const pillClass = (isActive: boolean) => (isActive ? 'bg-primary/15' : '');
</script>

<template>
  <nav
    aria-label="Nawigacja urządzeń"
    class="fixed inset-x-0 bottom-0 z-40 grid grid-flow-col auto-cols-fr border-t border-surface-200 bg-surface-0 px-1 pb-[env(safe-area-inset-bottom)] dark:border-surface-700 dark:bg-surface-900"
  >
    <router-link
      v-for="item in items"
      :key="item.section"
      :to="item.to"
      :aria-current="active === item.section ? 'page' : undefined"
      class="flex h-18 flex-col items-center justify-center gap-1 text-[11px] transition-colors"
      :class="itemClass(active === item.section)"
    >
      <span
        class="flex h-7.5 w-14 items-center justify-center rounded-full"
        :class="pillClass(active === item.section)"
      >
        <i :class="`pi ${item.icon} text-lg`" aria-hidden="true" />
      </span>
      {{ item.label }}
    </router-link>
    <button
      type="button"
      class="flex h-18 flex-col items-center justify-center gap-1 text-[11px] transition-colors"
      :class="itemClass(false)"
      @click="emit('more')"
    >
      <span class="flex h-7.5 w-14 items-center justify-center rounded-full">
        <i class="pi pi-bars text-lg" aria-hidden="true" />
      </span>
      Więcej
    </button>
  </nav>
</template>
