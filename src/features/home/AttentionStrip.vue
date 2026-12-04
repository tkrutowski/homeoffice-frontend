<script setup lang="ts">
  import { computed } from 'vue';
  import { useAppNotifications } from '@/composables/useAppNotifications';
  import type { NotificationModule } from '@/types/Notification';

  /**
   * „Wymaga uwagi” na stronie głównej - te same źródła co dzwonek (`useAppNotifications`, Query dedupuje zapytania).
   * Bez pozycji z `count > 0` pasek się nie pokazuje.
   */
  const notifications = useAppNotifications();
  const visible = computed(() => notifications.value.filter(n => n.count > 0));

  const MODULE_LABELS: Record<NotificationModule, string> = {
    finance: 'Finanse',
    library: 'Biblioteka',
    device: 'Urządzenia',
    share: 'Wspólne',
    admin: 'Administracja',
  };
</script>

<template>
  <section
    v-if="visible.length"
    aria-label="Wymaga uwagi"
    class="flex flex-wrap items-center gap-x-3.5 gap-y-2 rounded-2xl border border-primary-200 bg-primary-50 px-4 py-3 dark:border-primary-900 dark:bg-primary-950/40"
  >
    <span class="flex items-center gap-2 text-sm font-semibold text-primary-800 dark:text-primary-300">
      <i class="pi pi-bell" aria-hidden="true" />
      Wymaga uwagi
    </span>
    <router-link
      v-for="notification in visible"
      :key="notification.id"
      :to="notification.route"
      class="flex min-h-10 items-center gap-2 rounded-full bg-surface-0 px-3.5 text-sm text-surface-900 shadow-xs transition-colors hover:bg-surface-100 dark:bg-surface-800 dark:text-surface-0 dark:hover:bg-surface-700"
    >
      <i :class="notification.icon" class="text-surface-600 dark:text-surface-400" aria-hidden="true" />
      {{ notification.label }}
      <span class="text-xs text-surface-600 dark:text-surface-400">{{ MODULE_LABELS[notification.module] }}</span>
    </router-link>
  </section>
</template>
