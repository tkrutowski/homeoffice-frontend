<script setup lang="ts">
  import { computed } from 'vue';
  import { useRouter, type RouteLocationRaw } from 'vue-router';
  import { useAuthorizationStore } from '@/stores/authorization';
  import { useTheme } from '@/composables/useTheme';
  import { DEVICE_NEW_ITEMS } from '@/features/device/_shared/deviceNewItems';

  /** Arkusz „Więcej” z dolnej nawigacji Urządzeń (telefon): dodawanie, motyw, powrót do HomeOffice, wylogowanie. */
  const visible = defineModel<boolean>('visible', { default: false });

  const router = useRouter();
  const authorizationStore = useAuthorizationStore();
  const { isDark, setDark } = useTheme();

  const newItems = computed(() => DEVICE_NEW_ITEMS.filter(item => item.can(authorizationStore)));

  function go(to: RouteLocationRaw) {
    visible.value = false;
    void router.push(to);
  }

  function logout() {
    visible.value = false;
    authorizationStore.logout();
  }

  const rowClass =
    'flex min-h-13 w-full items-center gap-3.5 px-5 text-left text-[15px] text-surface-900 transition-colors hover:bg-surface-100 dark:text-surface-0 dark:hover:bg-surface-800';
  const iconClass = 'text-lg text-surface-600 dark:text-surface-400';
  const groupLabelClass =
    'px-5 pb-1 pt-2 text-xs font-semibold uppercase tracking-wider text-surface-600 dark:text-surface-400';
</script>

<template>
  <Drawer
    v-model:visible="visible"
    position="bottom"
    header="Więcej"
    :pt="{
      root: { class: 'h-auto! max-h-[85dvh] rounded-t-2xl' },
      header: { class: 'pb-2!' },
      content: { class: 'px-0! pb-[calc(0.75rem+env(safe-area-inset-bottom))]!' },
    }"
  >
    <template v-if="newItems.length > 0">
      <p :class="groupLabelClass">Dodaj</p>
      <div class="grid grid-cols-2 gap-2.5 px-4 pb-3 pt-1">
        <Button
          v-for="(item, index) in newItems"
          :key="item.label"
          :label="item.label"
          :icon="`pi ${item.icon}`"
          :outlined="index > 0"
          class="h-12"
          @click="go(item.to)"
        />
      </div>
    </template>

    <p :class="groupLabelClass">Aplikacja</p>
    <label :class="rowClass" class="cursor-pointer">
      <i class="pi pi-moon" :class="iconClass" aria-hidden="true" />
      <span class="flex-1">Ciemny motyw</span>
      <ToggleSwitch :model-value="isDark" @update:model-value="setDark" />
    </label>
    <button type="button" :class="rowClass" @click="go({ name: 'Home' })">
      <i class="pi pi-home" :class="iconClass" aria-hidden="true" />
      Wróć do HomeOffice
    </button>
    <button
      v-if="authorizationStore.isAuthenticatedOrToken"
      type="button"
      :class="rowClass"
      class="text-red-600! dark:text-red-400!"
      @click="logout"
    >
      <i class="pi pi-power-off text-lg" aria-hidden="true" />
      Wyloguj
    </button>
  </Drawer>
</template>
