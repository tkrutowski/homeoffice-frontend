<script setup lang="ts">
  import { useRouter, type RouteLocationRaw } from 'vue-router';
  import { useAuthorizationStore } from '@/stores/authorization';
  import { useUserBadge } from '@/composables/useUserBadge';
  import { useTheme } from '@/composables/useTheme';
  import { EC2_CONTROL_ENABLED, EC2_INSTANCE_ID, EC2_INSTANCE_NAME, SMARTGAZ_INSTANCE_ID } from '@/config/ec2';
  import ServerStatusRow from '@/components/layout/ServerStatusRow.vue';

  /**
   * Menu konta - wspólna treść okienka pod plakietką w `TheHeader` (przeglądarka) i arkusza `AccountSheet` (telefon):
   * ustawienia, administracja, serwer (EC2), motyw (tylko arkusz - w przeglądarce jest w nagłówku), wylogowanie.
   */
  const props = defineProps<{
    /** Arkusz na telefonie: większe wiersze, awatar w nagłówku, przełącznik motywu. */
    sheet?: boolean;
  }>();
  const emit = defineEmits<{ (e: 'close'): void }>();

  const router = useRouter();
  const authStore = useAuthorizationStore();
  const { fullName, email, initials, avatarUrl, showAvatarImage, onAvatarError } = useUserBadge();
  const { isDark, setDark } = useTheme();

  const adminLinks: { label: string; icon: string; to: RouteLocationRaw }[] = [
    { label: 'Użytkownicy i uprawnienia', icon: 'pi-users', to: { name: 'Users' } },
    { label: 'Logi', icon: 'pi-list', to: { name: 'Logs' } },
  ];

  function go(to: RouteLocationRaw) {
    emit('close');
    void router.push(to);
  }

  function logout() {
    emit('close');
    authStore.logout();
  }

  const rowClass = props.sheet
    ? 'flex min-h-13 w-full items-center gap-3.5 px-5 text-left text-[15px] text-surface-900 transition-colors hover:bg-surface-100 dark:text-surface-0 dark:hover:bg-surface-800'
    : 'flex min-h-10 w-full items-center gap-2.5 rounded-lg px-3 text-left text-sm text-surface-900 transition-colors hover:bg-surface-100 dark:text-surface-0 dark:hover:bg-surface-800';
  const iconClass = props.sheet
    ? 'text-lg text-surface-600 dark:text-surface-400'
    : 'text-sm text-surface-600 dark:text-surface-400';
  const groupLabelClass = props.sheet
    ? 'px-5 pb-1 pt-3 text-xs font-semibold uppercase tracking-wider text-surface-600 dark:text-surface-400'
    : 'px-3 pb-1 pt-3 text-[11px] font-semibold uppercase tracking-wider text-surface-600 dark:text-surface-400';
  const dividerClass = props.sheet
    ? 'mx-5 my-1.5 h-px bg-surface-200 dark:bg-surface-700'
    : 'my-1 h-px bg-surface-200 dark:bg-surface-700';
</script>

<template>
  <div class="flex flex-col">
    <div
      class="flex items-center gap-3.5 border-b border-surface-200 dark:border-surface-700"
      :class="sheet ? 'px-5 pb-3.5' : 'mb-1 px-3 pb-3 pt-2'"
    >
      <span
        v-if="sheet"
        class="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary text-base font-bold text-primary-contrast"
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
      <span class="flex min-w-0 flex-col gap-0.5">
        <span
          class="truncate font-semibold text-surface-900 dark:text-surface-0"
          :class="sheet ? 'text-[17px]' : 'text-sm'"
          >{{ fullName }}</span
        >
        <span
          v-if="email"
          class="truncate text-surface-600 dark:text-surface-400"
          :class="sheet ? 'text-sm' : 'text-xs'"
        >
          {{ email }}
        </span>
      </span>
    </div>

    <button type="button" :class="[rowClass, sheet ? 'mt-1.5' : '']" @click="go({ name: 'AccountSettings' })">
      <i class="pi pi-user" :class="iconClass" aria-hidden="true" />
      Ustawienia konta
    </button>

    <template v-if="authStore.hasAccessAdmin">
      <div :class="dividerClass" />
      <p :class="groupLabelClass">Administracja</p>
      <button v-for="link in adminLinks" :key="link.label" type="button" :class="rowClass" @click="go(link.to)">
        <i :class="['pi', link.icon, iconClass]" aria-hidden="true" />
        {{ link.label }}
      </button>
    </template>

    <template v-if="EC2_CONTROL_ENABLED">
      <div :class="dividerClass" />
      <p :class="groupLabelClass">Serwer</p>
      <ServerStatusRow :id-instance="EC2_INSTANCE_ID" :name-instance="EC2_INSTANCE_NAME" :sheet="sheet" />
      <ServerStatusRow
        v-if="authStore.hasAccessAdmin"
        :id-instance="SMARTGAZ_INSTANCE_ID"
        name-instance="Smartgaz"
        :sheet="sheet"
      />
    </template>

    <div :class="dividerClass" />
    <label v-if="sheet" :class="rowClass" class="cursor-pointer">
      <i class="pi pi-moon" :class="iconClass" aria-hidden="true" />
      <span class="flex-1">Ciemny motyw</span>
      <ToggleSwitch :model-value="isDark" @update:model-value="setDark" />
    </label>
    <button type="button" :class="rowClass" class="text-red-600! dark:text-red-400!" @click="logout">
      <i class="pi pi-power-off" :class="sheet ? 'text-lg' : 'text-sm'" aria-hidden="true" />
      Wyloguj
    </button>
  </div>
</template>
