<script setup lang="ts">
  import TheHeader from './components/TheHeader.vue';
  import AppMobileTopBar from '@/components/layout/AppMobileTopBar.vue';
  import Toast from 'primevue/toast';
  import { VueQueryDevtools } from '@tanstack/vue-query-devtools';
  import { useNotificationsWatcher } from '@/composables/useNotificationsWatcher';
  import { computed } from 'vue';
  import { useRoute } from 'vue-router';

  const isDev = import.meta.env.DEV;

  // Moduły z mobilnym paskiem (meta `mobileModuleBar`): na telefonie zamiast `TheHeader` własny pasek modułu,
  // a na dole stała nawigacja - `main` dostaje miejsce na nią (wysokość 4.5rem + bezpieczny obszar iOS).
  const route = useRoute();
  const mobileModuleBar = computed(() => route.meta.mobileModuleBar === true);
  // Strony HomeOffice (meta `mobileAppBar`): na telefonie wspólny `AppMobileTopBar`, bez dolnej nawigacji.
  const mobileAppBar = computed(() => route.meta.mobileAppBar === true);
  // Logowanie / reset hasła (meta `authPage`): bez nagłówka - strona ma własny układ `AuthLayout`.
  // Ukrywamy klasą, nie `v-if`: `ThemeSwitcher` w nagłówku przy montowaniu odczytuje zapisany motyw.
  const authPage = computed(() => route.meta.authPage === true);
  // Formularz (meta `mobileFormPage`) nie ma dolnej nawigacji - bez miejsca na nią.
  const mobileBottomNav = computed(() => mobileModuleBar.value && route.meta.mobileFormPage !== true);

  // Singleton — patrz komentarz w useNotificationsWatcher. Nie wołać nigdzie indziej.
  useNotificationsWatcher();
</script>

<template>
  <div class="flex min-h-dvh w-full flex-col">
    <Toast class="min-w-max shrink-0" />
    <div
      class="shrink-0"
      :class="{ hidden: authPage, 'hidden md:block': !authPage && (mobileModuleBar || mobileAppBar) }"
    >
      <TheHeader />
    </div>
    <AppMobileTopBar v-if="mobileAppBar" class="shrink-0 md:hidden" />
    <main
      class="flex min-h-0 w-full min-w-0 flex-1 flex-col"
      :class="{ 'pb-[calc(4.5rem+env(safe-area-inset-bottom))] md:pb-0': mobileBottomNav }"
    >
      <router-view />
    </main>
    <VueQueryDevtools v-if="isDev" />
  </div>
</template>
