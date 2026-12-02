<script lang="ts" setup>
  import { useAuthorizationStore } from '@/stores/authorization';
  import ThemeSwitcher from './ThemeSwitcher.vue';
  import InstanceControl from '@/components/share/InstanceControl.vue';
  import NotificationsBell from '@/components/NotificationsBell.vue';
  import { EC2_CONTROL_ENABLED, EC2_INSTANCE_ID, EC2_INSTANCE_NAME } from '@/config/ec2';
  import { useUserBadge } from '@/composables/useUserBadge';
  import { ref } from 'vue';
  import { useRouter } from 'vue-router';
  import type { MenuItem } from 'primevue/menuitem';

  const authStore = useAuthorizationStore();
  const router = useRouter();
  const { fullName, email, initials, avatarUrl, showAvatarImage, onAvatarError } = useUserBadge();

  // Menu konta pod plakietką - jedno miejsce na wylogowanie we wszystkich modułach.
  const accountMenu = ref();
  const accountMenuItems: MenuItem[] = [
    { label: 'Ustawienia konta', icon: 'pi pi-user', command: () => void router.push({ name: 'AccountSettings' }) },
    { separator: true },
    {
      label: 'Wyloguj',
      icon: 'pi pi-power-off',
      class: 'text-red-600 dark:text-red-400',
      command: () => authStore.logout(),
    },
  ];
</script>

<template>
  <header class="flex h-20 w-full items-center justify-between gap-4 bg-[#515455] px-6 sm:px-10">
    <router-link :to="{ name: 'Home' }" class="flex items-center gap-3">
      <img src="/homeoffice-mark.svg" alt="HomeOffice logo" class="h-10 w-10" />
      <span class="text-xl font-bold text-surface-0">HomeOffice</span>
    </router-link>

    <div class="flex items-center gap-4">
      <div v-if="EC2_CONTROL_ENABLED" class="flex items-center gap-1">
        <InstanceControl
          v-if="authStore.hasAccessAdmin"
          :idInstance="'i-0c84ab8759cefd840'"
          :nameInstance="'Smartgaz'"
        />
        <InstanceControl :idInstance="EC2_INSTANCE_ID" :nameInstance="EC2_INSTANCE_NAME" />
      </div>

      <NotificationsBell v-if="authStore.isAuthenticatedOrToken" />
      <ThemeSwitcher />

      <button
        v-if="authStore.isAuthenticatedOrToken"
        type="button"
        class="flex items-center gap-3 rounded-full border-2 border-primary py-1.5 pl-1.5 pr-4 transition-colors hover:bg-white/10"
        aria-haspopup="menu"
        aria-controls="account-menu"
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
        <span class="max-w-48 truncate text-lg font-bold text-surface-0">{{ fullName }}</span>
        <i class="pi pi-chevron-down text-xs text-surface-0" aria-hidden="true" />
      </button>
      <router-link
        v-else
        :to="{ name: 'login' }"
        class="rounded-lg border-2 border-primary px-4 py-2 font-bold uppercase tracking-wider text-primary hover:bg-white/10"
      >
        Zaloguj
      </router-link>
      <Menu id="account-menu" ref="accountMenu" :model="accountMenuItems" popup class="min-w-60">
        <template #start>
          <div class="flex flex-col gap-0.5 border-b border-surface-200 px-3 pb-3 pt-2 dark:border-surface-700">
            <span class="text-sm font-semibold text-surface-900 dark:text-surface-0">{{ fullName }}</span>
            <span v-if="email" class="text-xs text-surface-600 dark:text-surface-400">{{ email }}</span>
          </div>
        </template>
      </Menu>
    </div>
  </header>
</template>
