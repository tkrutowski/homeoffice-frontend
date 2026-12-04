<script setup lang="ts">
  import type { RouteLocationRaw } from 'vue-router';

  /**
   * Karta modułu na stronie głównej: nagłówek (ikona, nazwa, podtytuł) prowadzi na stronę główną modułu,
   * treść w slocie domyślnym, szybkie akcje (`ModuleCardAction`) w slocie `actions`.
   * Bez dostępu (`locked`): przyciemniony nagłówek z „Brak dostępu”, bez treści i akcji.
   */
  defineProps<{
    icon: string;
    title: string;
    subtitle?: string;
    to: RouteLocationRaw;
    locked?: boolean;
  }>();
</script>

<template>
  <article
    class="flex min-w-0 flex-col overflow-hidden rounded-2xl border border-surface-200 bg-surface-0 dark:border-surface-700 dark:bg-surface-900"
    :class="{ 'opacity-60': locked }"
  >
    <component
      :is="locked ? 'div' : 'router-link'"
      :to="locked ? undefined : to"
      class="flex items-center gap-3.5 p-4 transition-colors md:px-5 md:pb-4 md:pt-5"
      :class="{ 'hover:bg-surface-50 dark:hover:bg-surface-800/60': !locked }"
    >
      <span
        class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary-50 text-primary dark:bg-primary-950 md:h-12 md:w-12"
      >
        <i :class="`pi ${icon} text-xl`" aria-hidden="true" />
      </span>
      <span class="flex min-w-0 flex-1 flex-col">
        <h2 class="m-0 text-lg font-bold text-surface-900 dark:text-surface-0 md:text-[19px]">{{ title }}</h2>
        <span class="truncate text-sm text-surface-600 dark:text-surface-400">
          {{ locked ? 'Brak dostępu' : subtitle }}
        </span>
      </span>
      <i
        :class="locked ? 'pi pi-lock' : 'pi pi-chevron-right'"
        class="text-sm text-surface-500 dark:text-surface-400"
        aria-hidden="true"
      />
    </component>

    <template v-if="!locked">
      <div class="flex flex-1 flex-col gap-3.5 px-4 pb-4 md:px-5 md:pb-5">
        <slot />
      </div>
      <div
        v-if="$slots.actions"
        class="grid grid-cols-2 gap-2 border-t border-surface-200 px-4 py-3 dark:border-surface-700 md:px-5 md:py-3.5"
      >
        <slot name="actions" />
      </div>
    </template>
  </article>
</template>
