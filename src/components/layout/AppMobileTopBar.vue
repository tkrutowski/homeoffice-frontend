<script setup lang="ts">
  import { computed, ref } from 'vue';
  import { useRoute, useRouter } from 'vue-router';
  import { useAuthorizationStore } from '@/stores/authorization';
  import { useUserBadge } from '@/composables/useUserBadge';
  import NotificationsBell from '@/components/NotificationsBell.vue';
  import AccountSheet from '@/components/layout/AccountSheet.vue';

  /**
   * Górny pasek stron HomeOffice (strona główna, konto, administracja) na telefonie (< md) - zastępuje `TheHeader`
   * (meta `mobileAppBar`). Strona główna: logo; podstrona (meta `mobileTitle`): „←” i tytuł.
   * Awatar otwiera arkusz konta. Tło jak w `TheHeader` (stałe, ciemne), więc treść w jasnych kolorach.
   */
  const route = useRoute();
  const router = useRouter();
  const authStore = useAuthorizationStore();
  const { fullName, initials, avatarUrl, showAvatarImage, onAvatarError } = useUserBadge();

  const title = computed(() => route.meta.mobileTitle ?? null);
  const showAccount = ref(false);

  // Wejście wprost (link, odświeżenie) nie ma poprzedniego wpisu w historii aplikacji - wtedy na stronę główną.
  function back() {
    if (window.history.state?.back) router.back();
    else void router.push({ name: 'Home' });
  }
</script>

<template>
  <header class="flex h-14 items-center gap-1 bg-[#515455] pr-2" :class="title ? 'pl-1' : 'pl-3.5'">
    <template v-if="title">
      <button
        type="button"
        class="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-surface-0 transition-colors hover:bg-white/10"
        aria-label="Wróć"
        @click="back"
      >
        <i class="pi pi-arrow-left text-lg" aria-hidden="true" />
      </button>
      <h1 class="m-0 min-w-0 flex-1 truncate text-lg font-bold text-surface-0">{{ title }}</h1>
    </template>
    <router-link v-else :to="{ name: 'Home' }" class="flex min-w-0 flex-1 items-center gap-2.5">
      <img src="/homeoffice-mark.svg" alt="" class="h-8 w-8 shrink-0" />
      <span class="truncate text-lg font-bold text-surface-0">HomeOffice</span>
    </router-link>

    <NotificationsBell v-if="authStore.isAuthenticatedOrToken" />

    <button
      v-if="authStore.isAuthenticatedOrToken"
      type="button"
      class="flex h-11 w-11 items-center justify-center"
      aria-haspopup="dialog"
      :aria-label="`Konto: ${fullName}`"
      @click="showAccount = true"
    >
      <span
        class="flex h-8.5 w-8.5 items-center justify-center overflow-hidden rounded-full bg-primary text-sm font-bold text-primary-contrast ring-2 ring-primary ring-offset-2 ring-offset-[#515455]"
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
    </button>
    <router-link
      v-else
      :to="{ name: 'login' }"
      class="rounded-lg px-3 py-2.5 text-sm font-bold uppercase tracking-wider text-primary"
    >
      Zaloguj
    </router-link>

    <AccountSheet v-model:visible="showAccount" />
  </header>
</template>
