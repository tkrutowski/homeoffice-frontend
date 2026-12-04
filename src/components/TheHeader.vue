<script lang="ts" setup>
  import { computed, ref } from 'vue';
  import { useRoute } from 'vue-router';
  import { useAuthorizationStore } from '@/stores/authorization';
  import ThemeSwitcher from './ThemeSwitcher.vue';
  import NotificationsBell from '@/components/NotificationsBell.vue';
  import AccountMenuContent from '@/components/layout/AccountMenuContent.vue';
  import { APP_MODULES } from '@/components/layout/appModules';
  import { useUserBadge } from '@/composables/useUserBadge';

  /**
   * Globalny nagłówek (na telefonie ukryty na trasach z `mobileModuleBar` / `mobileAppBar`).
   * Od lg linki do modułów (aktywny podkreślony), menu konta pod plakietką: ustawienia, administracja, serwer, wylogowanie.
   */
  const authStore = useAuthorizationStore();
  const route = useRoute();
  const { fullName, initials, avatarUrl, showAvatarImage, onAvatarError } = useUserBadge();

  const modules = computed(() =>
    authStore.isAuthenticatedOrToken ? APP_MODULES.filter(module => module.hasAccess(authStore)) : []
  );
  const activeModule = computed(() => APP_MODULES.find(module => module.matches(route.path))?.key ?? null);

  const accountMenu = ref();
  const accountMenuOpen = ref(false);

  // Aktywny moduł: kolor primary + podkreślenie u dołu (ramka 3px; nieaktywne mają przezroczystą, żeby tekst nie skakał).
  const moduleClass = (active: boolean) =>
    active ? 'border-b-primary text-primary font-semibold' : 'border-b-transparent text-surface-0 hover:bg-white/10';
</script>

<template>
  <header class="flex h-20 w-full items-center gap-4 bg-[#515455] px-6 sm:px-10">
    <router-link :to="{ name: 'Home' }" class="flex shrink-0 items-center gap-3 lg:mr-4">
      <img src="/homeoffice-mark.svg" alt="HomeOffice logo" class="h-10 w-10" />
      <span class="text-xl font-bold text-surface-0">HomeOffice</span>
    </router-link>

    <nav aria-label="Moduły" class="hidden min-w-0 flex-1 items-stretch self-stretch lg:flex">
      <router-link
        v-for="module in modules"
        :key="module.key"
        :to="module.to"
        :aria-current="activeModule === module.key ? 'page' : undefined"
        class="flex items-center gap-2 whitespace-nowrap border-y-[3px] border-t-transparent px-4 text-[15px] transition-colors"
        :class="moduleClass(activeModule === module.key)"
      >
        <i :class="`pi ${module.icon}`" aria-hidden="true" />
        {{ module.label }}
      </router-link>
    </nav>
    <span class="flex-1 lg:hidden" />

    <div class="flex items-center gap-2 sm:gap-4">
      <NotificationsBell v-if="authStore.isAuthenticatedOrToken" />
      <ThemeSwitcher />

      <button
        v-if="authStore.isAuthenticatedOrToken"
        type="button"
        class="flex items-center gap-3 rounded-full border-2 border-primary p-1.5 transition-colors hover:bg-white/10 xl:pr-4"
        aria-haspopup="true"
        :aria-expanded="accountMenuOpen"
        :aria-label="`Konto: ${fullName}`"
        @click="accountMenu?.toggle($event)"
      >
        <span
          class="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary text-base font-bold text-primary-contrast"
        >
          <img
            v-if="showAvatarImage"
            :src="avatarUrl!"
            alt=""
            class="h-full w-full object-cover"
            referrerpolicy="no-referrer"
            @error="onAvatarError"
          />
          <template v-else>{{ initials }}</template>
        </span>
        <span class="hidden max-w-48 truncate text-lg font-bold text-surface-0 xl:inline">{{ fullName }}</span>
        <i class="pi pi-chevron-down hidden text-xs text-surface-0 xl:inline" aria-hidden="true" />
      </button>
      <router-link
        v-else
        :to="{ name: 'login' }"
        class="rounded-lg border-2 border-primary px-4 py-2 font-bold uppercase tracking-wider text-primary hover:bg-white/10"
      >
        Zaloguj
      </router-link>
      <Popover
        ref="accountMenu"
        :pt="{ content: { class: 'w-75 p-1.5!' } }"
        @show="accountMenuOpen = true"
        @hide="accountMenuOpen = false"
      >
        <AccountMenuContent @close="accountMenu?.hide()" />
      </Popover>
    </div>
  </header>
</template>
