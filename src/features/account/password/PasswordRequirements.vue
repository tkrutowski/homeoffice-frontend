<script setup lang="ts">
  import { computed } from 'vue';
  import { PASSWORD_RULES } from '@/features/account/password/api/passwordApi';

  /**
   * Wymagania hasła odhaczane na bieżąco (zamiast błędu dopiero po wysłaniu).
   * `showErrors` (po próbie zapisu): niespełnione warunki na czerwono.
   */
  const props = defineProps<{ password: string; showErrors?: boolean }>();

  const rules = computed(() => PASSWORD_RULES.map(rule => ({ label: rule.label, met: rule.test(props.password) })));
</script>

<template>
  <ul class="m-0 flex list-none flex-col gap-1 p-0 text-sm" aria-label="Wymagania hasła">
    <li
      v-for="rule in rules"
      :key="rule.label"
      class="flex items-center gap-2"
      :class="
        rule.met
          ? 'text-green-700 dark:text-green-400'
          : showErrors
            ? 'text-red-600 dark:text-red-400'
            : 'text-surface-600 dark:text-surface-400'
      "
    >
      <i :class="rule.met ? 'pi pi-check-circle' : 'pi pi-circle'" class="text-xs" aria-hidden="true" />
      {{ rule.label }}
      <span class="sr-only">{{ rule.met ? '(spełnione)' : '(niespełnione)' }}</span>
    </li>
  </ul>
</template>
