<script setup lang="ts">
  import { computed } from 'vue';
  import { useRoute, type RouteLocationRaw } from 'vue-router';
  import { useAuthorizationStore } from '@/stores/authorization';

  /**
   * Pasek sekcji administracji (od md; jak menu sekcji Library). Na telefonie administracja jest w arkuszu konta.
   * Użytkownicy tylko dla ROLE_ADMIN - Logi pokazują resztę zakładek także innym rolom.
   */
  const route = useRoute();
  const authStore = useAuthorizationStore();

  const links = computed<{ names: string[]; label: string; to: RouteLocationRaw }[]>(() => [
    ...(authStore.hasAccessAdmin
      ? [{ names: ['Users', 'UserDetail'], label: 'Użytkownicy', to: { name: 'Users' } }]
      : []),
    { names: ['Logs'], label: 'Logi', to: { name: 'Logs' } },
  ]);
  const isActive = (names: string[]) => names.includes(route.name as string);

  const linkClass = (active: boolean) =>
    active
      ? 'border-b-primary text-primary font-semibold'
      : 'border-b-transparent text-surface-700 font-medium hover:text-surface-900 dark:text-surface-300 dark:hover:text-surface-0';
</script>

<template>
  <div
    class="hidden h-15 items-stretch gap-3 border-b border-surface-200 bg-surface-0 px-4 md:flex lg:px-8 dark:border-surface-700 dark:bg-surface-900"
  >
    <span
      class="flex items-center pr-2 text-xs font-semibold uppercase tracking-wider text-surface-600 dark:text-surface-400"
    >
      Administracja
    </span>
    <nav aria-label="Menu administracji" class="flex min-w-0 flex-1 items-stretch">
      <router-link
        v-for="link in links"
        :key="link.label"
        :to="link.to"
        :aria-current="isActive(link.names) ? 'page' : undefined"
        class="flex shrink-0 items-center whitespace-nowrap border-y-[3px] border-t-transparent px-3.5 text-[15px] transition-colors"
        :class="linkClass(isActive(link.names))"
      >
        {{ link.label }}
      </router-link>
    </nav>
  </div>
</template>
