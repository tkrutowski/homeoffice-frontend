<script setup lang="ts">
  import { useAuthorizationStore } from '@/stores/authorization';
  import NotificationsBell from '@/components/NotificationsBell.vue';
  import { useUserBadge } from '@/composables/useUserBadge';
  import AccountSheet from '@/components/layout/AccountSheet.vue';
  import { ref } from 'vue';

  /**
   * Górny pasek Library na telefonie (< md) - zastępuje globalny `TheHeader` (patrz meta `mobileModuleBar`).
   * Tło jak w `TheHeader` (stałe, ciemne), więc treść w jasnych kolorach niezależnie od motywu.
   */
  defineProps<{
    /** Trwa pobieranie danych Library - cienki pasek postępu pod paskiem (zamiast ikony „dane aktualne”). */
    loading: boolean;
    /** Przycisk „Zapytaj AI” (ukryty na tablicy, gdzie jest panel). */
    showAsk: boolean;
  }>();
  const emit = defineEmits<{ (e: 'ask'): void }>();

  const authStore = useAuthorizationStore();
  const { fullName, initials, avatarUrl, showAvatarImage, onAvatarError } = useUserBadge();
  // Awatar otwiera arkusz konta - ten sam co na stronach HomeOffice (`AppMobileTopBar`).
  const showAccount = ref(false);
</script>

<template>
  <header class="relative flex h-14 items-center gap-1 bg-[#515455] pl-3.5 pr-2">
    <router-link :to="{ name: 'LibraryHome' }" class="flex min-w-0 flex-1 items-center gap-2.5">
      <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary">
        <i class="pi pi-book text-base text-primary-contrast" aria-hidden="true" />
      </span>
      <span class="truncate text-lg font-bold text-surface-0">Biblioteka</span>
    </router-link>

    <button
      v-if="showAsk"
      type="button"
      class="flex h-11 w-11 items-center justify-center rounded-lg text-surface-0 transition-colors hover:bg-white/10"
      aria-label="Zapytaj AI"
      @click="emit('ask')"
    >
      <i class="pi pi-sparkles text-xl" aria-hidden="true" />
    </button>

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

    <ProgressBar
      v-if="loading"
      mode="indeterminate"
      class="absolute inset-x-0 bottom-0"
      :pt="{ root: { class: 'h-0.5! rounded-none! bg-transparent!' } }"
      aria-label="Pobieranie danych"
    />
  </header>
</template>
