<script setup lang="ts">
  import { computed, ref } from 'vue';
  import { useRoute, useRouter } from 'vue-router';
  import { useIsFetching } from '@tanstack/vue-query';
  import type { MenuItem } from 'primevue/menuitem';
  import Menu from 'primevue/menu';
  import { useAuthorizationStore } from '@/stores/authorization';
  import { deviceKeys } from '@/features/device/_shared/queryKeys';
  import { useDeviceSection, useDeviceSectionLinks } from '@/features/device/_shared/useDeviceSection';
  import { DEVICE_NEW_ITEMS } from '@/features/device/_shared/deviceNewItems';
  import DeviceMobileTopBar from '@/features/device/_shared/DeviceMobileTopBar.vue';
  import DeviceBottomNav from '@/features/device/_shared/DeviceBottomNav.vue';
  import DeviceMoreSheet from '@/features/device/_shared/DeviceMoreSheet.vue';
  import DeviceDetailsPanel from '@/features/device/devices/DeviceDetailsPanel.vue';

  /**
   * Nawigacja Urządzeń. Telefon (< md): górny pasek modułu + dolna nawigacja + arkusz „Więcej” (meta `mobileModuleBar`).
   * Od md: pasek sekcji (same linki, aktywna podkreślona), „Dodaj” i pasek ładowania pod spodem.
   * Wylogowanie jest w menu konta w `TheHeader`.
   */
  const authorizationStore = useAuthorizationStore();
  const route = useRoute();
  const router = useRouter();
  // Formularz na telefonie ma własny nagłówek (meta `mobileFormPage`) - bez paska modułu i dolnej nawigacji.
  const mobileFormPage = computed(() => route.meta.mobileFormPage === true);
  const activeSection = useDeviceSection();
  const sectionLinks = useDeviceSectionLinks();
  const showMoreSheet = ref(false);

  const devicesFetching = useIsFetching({ queryKey: deviceKeys.devices.all() });
  const computersFetching = useIsFetching({ queryKey: deviceKeys.computers.all() });
  const allLoading = computed(() => devicesFetching.value + computersFetching.value > 0);

  const newMenu = ref<InstanceType<typeof Menu> | null>(null);
  const newMenuItems = computed<MenuItem[]>(() =>
    DEVICE_NEW_ITEMS.filter(item => item.can(authorizationStore)).map(item => ({
      label: item.label,
      icon: `pi ${item.icon}`,
      command: () => void router.push(item.to),
    }))
  );

  // Aktywna sekcja: kolor primary + podkreślenie u dołu (ramka 3px; nieaktywne mają przezroczystą, żeby tekst nie skakał).
  const linkClass = (active: boolean) =>
    active
      ? 'border-b-primary text-primary font-semibold'
      : 'border-b-transparent text-surface-700 font-medium hover:text-surface-900 dark:text-surface-300 dark:hover:text-surface-0';
</script>

<template>
  <template v-if="!mobileFormPage">
    <DeviceMobileTopBar class="md:hidden" :loading="allLoading" />
    <DeviceBottomNav class="md:hidden" @more="showMoreSheet = true" />
  </template>
  <DeviceMoreSheet v-model:visible="showMoreSheet" />
  <DeviceDetailsPanel />

  <div
    class="relative hidden h-15 items-stretch gap-3 border-b border-surface-200 bg-surface-0 px-4 md:flex lg:px-8 dark:border-surface-700 dark:bg-surface-900"
  >
    <nav aria-label="Menu urządzeń" class="flex min-w-0 flex-1 items-stretch overflow-x-auto [scrollbar-width:none]">
      <router-link
        v-for="link in sectionLinks"
        :key="link.section"
        :to="link.to"
        :aria-current="activeSection === link.section ? 'page' : undefined"
        class="flex shrink-0 items-center whitespace-nowrap border-y-[3px] border-t-transparent px-3.5 text-[15px] transition-colors"
        :class="linkClass(activeSection === link.section)"
      >
        {{ link.label }}
      </router-link>
    </nav>

    <div v-if="newMenuItems.length > 0" class="flex shrink-0 items-center">
      <Button label="Dodaj" icon="pi pi-plus" aria-haspopup="true" @click="newMenu?.toggle($event)" />
      <Menu ref="newMenu" :model="newMenuItems" popup />
    </div>

    <ProgressBar
      v-if="allLoading"
      mode="indeterminate"
      class="absolute inset-x-0 bottom-0"
      :pt="{ root: { class: 'h-0.5! rounded-none! bg-transparent!' } }"
      aria-label="Pobieranie danych"
    />
  </div>
</template>
