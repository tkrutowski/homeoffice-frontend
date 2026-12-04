<script setup lang="ts">
  import { computed, ref } from 'vue';
  import moment from 'moment';
  import { useToast } from 'primevue/usetoast';
  import type { MenuItem } from 'primevue/menuitem';
  import UserAvatar from '@/features/admin/users/UserAvatar.vue';
  import UserPrivileges from '@/features/admin/users/UserPrivileges.vue';
  import {
    useSendPasswordSetupLinkMutation,
    useSetUserEnabledMutation,
    useSetUserLockedMutation,
  } from '@/features/admin/users/queries/useUsersMutations';
  import { fullName, USER_STATUS_CLASSES, USER_STATUS_LABELS, userStatus } from '@/features/admin/users/userStatus';
  import type { AdminUser } from '@/features/admin/users/types';
  import { UtilsService } from '@/service/UtilsService';

  /** Konto użytkownika: zaproszenie, dostęp (aktywne / zablokowane), logowanie, uprawnienia. */
  const props = defineProps<{ user: AdminUser; isSelf: boolean }>();
  const emit = defineEmits<{ (e: 'edit', user: AdminUser): void; (e: 'delete', user: AdminUser): void }>();

  const toast = useToast();
  const setEnabled = useSetUserEnabledMutation();
  const setLocked = useSetUserLockedMutation();
  const sendLink = useSendPasswordSetupLinkMutation();

  const status = computed(() => userStatus(props.user));
  const name = computed(() => fullName(props.user));
  const date = (value: string | null, format = 'DD.MM.YYYY') => (value ? moment(value).format(format) : '–');

  const invitationExpired = computed(
    () => !!props.user.invitationExpiresAt && moment(props.user.invitationExpiresAt).isBefore(moment())
  );
  const invitationText = computed(() => {
    const { invitationSentAt, invitationExpiresAt } = props.user;
    if (!invitationSentAt) return 'Zaproszenia jeszcze nie wysłano albo link został już użyty.';
    const sent = `Zaproszenie wysłane ${date(invitationSentAt, 'DD.MM, HH:mm')}`;
    if (!invitationExpiresAt) return `${sent}.`;
    return invitationExpired.value
      ? `${sent}, link wygasł ${date(invitationExpiresAt, 'DD.MM, HH:mm')}.`
      : `${sent}, link ważny do ${date(invitationExpiresAt, 'DD.MM, HH:mm')}.`;
  });

  function showError(error: unknown, fallback: string) {
    toast.add({
      severity: 'error',
      summary: 'Błąd',
      detail: UtilsService.getApiErrorMessage(error, fallback),
      life: 5000,
    });
  }

  async function toggleEnabled(enabled: boolean) {
    try {
      await setEnabled.mutateAsync({ id: props.user.id, enabled });
      toast.add({
        severity: 'success',
        summary: 'Konto',
        detail: `${name.value}: konto ${enabled ? 'włączone' : 'wyłączone'}`,
        life: 3000,
      });
    } catch (error) {
      showError(error, 'Nie udało się zmienić stanu konta.');
    }
  }

  async function toggleLocked(locked: boolean) {
    try {
      await setLocked.mutateAsync({ id: props.user.id, locked });
      toast.add({
        severity: 'success',
        summary: 'Konto',
        detail: `${name.value}: konto ${locked ? 'zablokowane' : 'odblokowane'}`,
        life: 3000,
      });
    } catch (error) {
      showError(error, 'Nie udało się zmienić blokady konta.');
    }
  }

  async function sendSetupLink() {
    if (!props.user.email) {
      toast.add({
        severity: 'warn',
        summary: 'Brak e-maila',
        detail: 'Uzupełnij adres e-mail w „Edytuj dane”.',
        life: 5000,
      });
      return;
    }
    try {
      await sendLink.mutateAsync(props.user.id);
      toast.add({
        severity: 'success',
        summary: status.value === 'invited' ? 'Zaproszenie' : 'Link do hasła',
        detail: `Wysłano na ${props.user.email}`,
        life: 4000,
      });
    } catch (error) {
      showError(error, 'Nie udało się wysłać linku.');
    }
  }

  const moreMenu = ref();
  const moreItems = computed<MenuItem[]>(() => [
    { label: 'Edytuj dane', icon: 'pi pi-pencil', command: () => emit('edit', props.user) },
    { separator: true },
    {
      label: 'Usuń konto',
      icon: 'pi pi-trash',
      class: 'text-red-600 dark:text-red-400',
      disabled: props.isSelf,
      command: () => emit('delete', props.user),
    },
  ]);
</script>

<template>
  <div class="flex flex-col gap-4 p-4 md:gap-5 md:px-8 md:py-6">
    <div class="flex items-center gap-4">
      <UserAvatar :user="user" :size="56" :muted="status !== 'active'" />
      <div class="flex min-w-0 flex-1 flex-col gap-1">
        <div class="flex flex-wrap items-center gap-2.5">
          <h1 class="m-0 truncate text-xl font-bold text-surface-900 dark:text-surface-0 md:text-2xl">{{ name }}</h1>
          <span class="rounded-full px-2.5 py-0.5 text-xs font-semibold" :class="USER_STATUS_CLASSES[status]">
            {{ USER_STATUS_LABELS[status] }}
          </span>
        </div>
        <span class="truncate text-sm text-surface-600 dark:text-surface-400">
          {{ user.username }}<template v-if="user.email"> · {{ user.email }}</template>
          <span class="hidden md:inline"> · w HomeOffice od {{ date(user.joinDate) }}</span>
        </span>
      </div>
      <Button
        label="Edytuj dane"
        icon="pi pi-pencil"
        severity="secondary"
        outlined
        class="hidden h-11 md:inline-flex"
        @click="emit('edit', user)"
      />
      <Button
        icon="pi pi-ellipsis-v"
        severity="secondary"
        outlined
        class="h-11 w-11"
        aria-label="Więcej akcji"
        aria-haspopup="true"
        @click="moreMenu?.toggle($event)"
      />
      <Menu ref="moreMenu" :model="moreItems" popup />
    </div>

    <section
      v-if="status === 'invited'"
      aria-label="Zaproszenie"
      class="flex flex-col gap-3 rounded-2xl border border-sky-200 bg-sky-50 p-4 dark:border-sky-900 dark:bg-sky-950/50 md:flex-row md:items-center"
    >
      <span class="flex flex-1 flex-col gap-1">
        <b class="text-[15px] text-sky-900 dark:text-sky-200">Zaproszony – jeszcze się nie zalogował</b>
        <span
          class="text-sm"
          :class="invitationExpired ? 'text-red-700 dark:text-red-300' : 'text-sky-800 dark:text-sky-300'"
        >
          {{ invitationText }}
        </span>
      </span>
      <Button
        :label="user.invitationSentAt ? 'Wyślij zaproszenie ponownie' : 'Wyślij zaproszenie'"
        icon="pi pi-envelope"
        outlined
        class="h-11 shrink-0"
        :loading="sendLink.isPending.value"
        @click="sendSetupLink"
      />
    </section>

    <div class="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <section
        aria-labelledby="access-heading"
        class="flex flex-col gap-3.5 rounded-2xl border border-surface-200 bg-surface-0 p-4 dark:border-surface-700 dark:bg-surface-900 md:p-5"
      >
        <h2 id="access-heading" class="m-0 text-base font-bold text-surface-900 dark:text-surface-0">
          Dostęp do konta
        </h2>
        <label class="flex cursor-pointer items-center gap-3.5">
          <span class="flex flex-1 flex-col gap-0.5">
            <b class="text-sm text-surface-900 dark:text-surface-0">Konto aktywne</b>
            <span class="text-xs text-surface-600 dark:text-surface-400">
              {{
                isSelf ? 'Nie możesz wyłączyć własnego konta.' : 'Wyłączone konto nie może się zalogować, dane zostają.'
              }}
            </span>
          </span>
          <ToggleSwitch
            :model-value="user.enabled"
            :disabled="isSelf || setEnabled.isPending.value"
            aria-label="Konto aktywne"
            @update:model-value="toggleEnabled"
          />
        </label>
        <label class="flex cursor-pointer items-center gap-3.5">
          <span class="flex flex-1 flex-col gap-0.5">
            <b class="text-sm text-surface-900 dark:text-surface-0">Zablokowane</b>
            <span class="text-xs text-surface-600 dark:text-surface-400">
              {{
                isSelf
                  ? 'Nie możesz zablokować własnego konta.'
                  : 'Tymczasowa blokada logowania, np. po podejrzanym logowaniu.'
              }}
            </span>
          </span>
          <ToggleSwitch
            :model-value="!user.notLocked"
            :disabled="isSelf || setLocked.isPending.value"
            aria-label="Zablokowane"
            @update:model-value="toggleLocked"
          />
        </label>
      </section>

      <section
        aria-labelledby="login-heading"
        class="flex flex-col gap-3.5 rounded-2xl border border-surface-200 bg-surface-0 p-4 dark:border-surface-700 dark:bg-surface-900 md:p-5"
      >
        <h2 id="login-heading" class="m-0 text-base font-bold text-surface-900 dark:text-surface-0">Logowanie</h2>
        <dl class="m-0 grid grid-cols-3 gap-2.5 text-[13px]">
          <div class="flex flex-col gap-0.5">
            <dt class="text-surface-600 dark:text-surface-400">Ostatnio</dt>
            <dd class="m-0 font-semibold text-surface-900 dark:text-surface-0">
              {{ user.lastLoginDate ? date(user.lastLoginDate, 'DD.MM.YYYY, HH:mm') : 'nigdy' }}
            </dd>
          </div>
          <div class="flex flex-col gap-0.5">
            <dt class="text-surface-600 dark:text-surface-400">Google</dt>
            <dd
              class="m-0 font-semibold"
              :class="user.googleLinked ? 'text-green-700 dark:text-green-400' : 'text-surface-900 dark:text-surface-0'"
            >
              {{ user.googleLinked ? 'połączone' : 'nie' }}
            </dd>
          </div>
          <div class="flex flex-col gap-0.5">
            <dt class="text-surface-600 dark:text-surface-400">Klucze dostępu</dt>
            <dd class="m-0 font-semibold text-surface-900 dark:text-surface-0">{{ user.passkeyCount ?? 0 }}</dd>
          </div>
        </dl>
        <Button
          v-if="status !== 'invited'"
          label="Wyślij link do zmiany hasła"
          icon="pi pi-envelope"
          severity="secondary"
          outlined
          class="h-10 self-start"
          :loading="sendLink.isPending.value"
          @click="sendSetupLink"
        />
      </section>
    </div>

    <UserPrivileges :user-id="user.id" :is-self="isSelf" />
  </div>
</template>
