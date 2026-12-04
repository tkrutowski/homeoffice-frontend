<script setup lang="ts">
  import AccountMenuContent from '@/components/layout/AccountMenuContent.vue';

  /** Menu konta na telefonie - arkusz od dołu otwierany awatarem w `AppMobileTopBar`. */
  const visible = defineModel<boolean>('visible', { default: false });
</script>

<template>
  <Drawer
    v-model:visible="visible"
    position="bottom"
    :show-close-icon="false"
    aria-label="Konto"
    :pt="{
      root: { class: 'h-auto! max-h-[85dvh] rounded-t-2xl' },
      header: { class: 'flex! justify-center! p-0! pt-2! pb-3!' },
      content: { class: 'px-0! pb-[calc(0.75rem+env(safe-area-inset-bottom))]!' },
    }"
  >
    <template #header>
      <span class="h-1 w-10 rounded-full bg-surface-300 dark:bg-surface-600" aria-hidden="true" />
    </template>
    <AccountMenuContent sheet @close="visible = false" />
  </Drawer>
</template>
