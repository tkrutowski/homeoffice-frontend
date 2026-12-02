<script setup lang="ts">
  import { useRouter, type RouteLocationRaw } from 'vue-router';
  import { useAuthorizationStore } from '@/stores/authorization';
  import { useTheme } from '@/composables/useTheme';

  /** Arkusz „Więcej” z dolnej nawigacji Library (telefon): rzadsze widoki, motyw, powrót do HomeOffice, wylogowanie. */
  const visible = defineModel<boolean>('visible', { default: false });
  const emit = defineEmits<{ (e: 'ask'): void }>();

  const router = useRouter();
  const authorizationStore = useAuthorizationStore();
  const { isDark, setDark } = useTheme();

  const links: { label: string; icon: string; to: RouteLocationRaw }[] = [
    { label: 'Autorzy', icon: 'pi-users', to: { name: 'Authors' } },
    { label: 'Księgarnie', icon: 'pi-shop', to: { name: 'Bookstores' } },
    { label: 'Statystyki', icon: 'pi-chart-line', to: { name: 'Statistics' } },
    { label: 'Szukaj cyklu', icon: 'pi-search', to: { name: 'SeriesSearch' } },
  ];

  function go(to: RouteLocationRaw) {
    visible.value = false;
    void router.push(to);
  }

  function ask() {
    visible.value = false;
    emit('ask');
  }

  function logout() {
    visible.value = false;
    authorizationStore.logout();
  }

  const rowClass =
    'flex min-h-13 w-full items-center gap-3.5 px-5 text-left text-[15px] text-surface-900 transition-colors hover:bg-surface-100 dark:text-surface-0 dark:hover:bg-surface-800';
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
    <div class="grid grid-cols-2 gap-2.5 px-4 pb-3">
      <Button
        v-if="authorizationStore.hasAccessLibrary"
        label="Nowa książka"
        icon="pi pi-plus"
        class="h-14"
        @click="go({ name: 'Book', params: { isEdit: 'false', bookId: 0 } })"
      />
      <Button
        v-if="authorizationStore.hasAccessLibrary"
        label="Zapytaj AI"
        icon="pi pi-sparkles"
        outlined
        class="h-14"
        @click="ask"
      />
    </div>

    <p :class="groupLabelClass">Biblioteka</p>
    <button v-for="link in links" :key="link.label" type="button" :class="rowClass" @click="go(link.to)">
      <i :class="`pi ${link.icon} text-lg text-surface-600 dark:text-surface-400`" aria-hidden="true" />
      {{ link.label }}
    </button>

    <div class="mx-5 my-2 h-px bg-surface-200 dark:bg-surface-700" />
    <p :class="groupLabelClass">Aplikacja</p>
    <label :class="rowClass" class="cursor-pointer">
      <i class="pi pi-moon text-lg text-surface-600 dark:text-surface-400" aria-hidden="true" />
      <span class="flex-1">Ciemny motyw</span>
      <ToggleSwitch :model-value="isDark" @update:model-value="setDark" />
    </label>
    <button type="button" :class="rowClass" @click="go({ name: 'Home' })">
      <i class="pi pi-home text-lg text-surface-600 dark:text-surface-400" aria-hidden="true" />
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
