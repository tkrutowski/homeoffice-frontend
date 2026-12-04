<script setup lang="ts">
  import { computed, ref } from 'vue';
  import moment from 'moment';
  import UserAvatar from '@/features/admin/users/UserAvatar.vue';
  import { fullName, USER_STATUS_CLASSES, USER_STATUS_LABELS, userStatus } from '@/features/admin/users/userStatus';
  import type { AdminUser, UserStatus } from '@/features/admin/users/types';

  /** Lista użytkowników: wyszukiwanie (imię, login, e-mail), filtry stanu z licznikami, „＋”. */
  const props = defineProps<{ users: AdminUser[]; loading: boolean; selectedId: number | null }>();
  const emit = defineEmits<{ (e: 'add'): void }>();

  type Filter = 'all' | 'active' | 'invited' | 'inactive';
  const filter = ref<Filter>('all');
  const search = ref('');

  // „Wyłączeni” obejmuje też zablokowanych - oba stany to brak możliwości logowania.
  const matchesFilter = (status: UserStatus, value: Filter) =>
    value === 'all' ||
    (value === 'active' && status === 'active') ||
    (value === 'invited' && status === 'invited') ||
    (value === 'inactive' && (status === 'disabled' || status === 'locked'));

  const filters = computed(() =>
    (
      [
        { value: 'all', label: 'Wszyscy' },
        { value: 'active', label: 'Aktywni' },
        { value: 'invited', label: 'Zaproszeni' },
        { value: 'inactive', label: 'Wyłączeni' },
      ] as { value: Filter; label: string }[]
    ).map(item => ({
      ...item,
      count: props.users.filter(user => matchesFilter(userStatus(user), item.value)).length,
    }))
  );

  const visible = computed(() => {
    const text = search.value.trim().toLowerCase();
    return props.users
      .filter(user => matchesFilter(userStatus(user), filter.value))
      .filter(
        user =>
          !text || [fullName(user), user.username, user.email].some(value => (value ?? '').toLowerCase().includes(text))
      )
      .sort((a, b) => fullName(a).localeCompare(fullName(b), 'pl'));
  });

  function subtitle(user: AdminUser): string {
    if (userStatus(user) === 'invited') {
      return user.invitationSentAt
        ? `zaproszenie wysłane ${moment(user.invitationSentAt).format('DD.MM')}`
        : 'jeszcze się nie zalogował';
    }
    return user.lastLoginDate ? `ostatnio ${relativeDay(user.lastLoginDate)}` : user.username;
  }

  // Intl zamiast `moment().fromNow()` - polskie dane językowe moment nie są wczytywane w aplikacji.
  const relativeFormat = new Intl.RelativeTimeFormat('pl', { numeric: 'auto' });
  function relativeDay(value: string): string {
    const days = moment().startOf('day').diff(moment(value).startOf('day'), 'days');
    if (days < 7) return relativeFormat.format(-days, 'day');
    if (days < 60) return relativeFormat.format(-Math.round(days / 7), 'week');
    return moment(value).format('DD.MM.YYYY');
  }
</script>

<template>
  <div class="flex min-h-0 flex-1 flex-col gap-3 p-4 md:p-5">
    <div class="flex gap-2">
      <IconField class="min-w-0 flex-1">
        <InputIcon class="pi pi-search" />
        <InputText
          v-model="search"
          placeholder="Szukaj: imię, login, e-mail"
          aria-label="Szukaj użytkownika"
          class="h-11"
          fluid
        />
      </IconField>
      <Button
        icon="pi pi-plus"
        class="h-11 w-11 shrink-0"
        aria-label="Nowy użytkownik"
        title="Nowy użytkownik"
        @click="emit('add')"
      />
    </div>

    <div class="flex flex-wrap gap-1.5" role="group" aria-label="Filtr stanu konta">
      <button
        v-for="item in filters"
        :key="item.value"
        type="button"
        :aria-pressed="filter === item.value"
        class="h-8 rounded-full px-3 text-[13px] transition-colors"
        :class="
          filter === item.value
            ? 'bg-primary-100 font-semibold text-primary-800 dark:bg-primary-950 dark:text-primary-300'
            : 'border border-surface-300 text-surface-700 hover:bg-surface-100 dark:border-surface-600 dark:text-surface-300 dark:hover:bg-surface-800'
        "
        @click="filter = item.value"
      >
        {{ item.label }} {{ item.count }}
      </button>
    </div>

    <div v-if="loading" class="flex flex-col gap-2">
      <Skeleton v-for="n in 4" :key="n" height="3.75rem" />
    </div>
    <p v-else-if="!visible.length" class="m-0 py-6 text-center text-sm text-surface-600 dark:text-surface-400">
      {{ users.length ? 'Nikt nie pasuje do wyszukiwania.' : 'Brak użytkowników.' }}
    </p>
    <ul v-else class="m-0 flex list-none flex-col gap-1 p-0">
      <li v-for="user in visible" :key="user.id">
        <router-link
          :to="{ name: 'UserDetail', params: { id: user.id } }"
          :aria-current="selectedId === user.id ? 'page' : undefined"
          class="flex min-h-15 items-center gap-3 rounded-xl px-3 py-2 transition-colors"
          :class="
            selectedId === user.id
              ? 'bg-surface-0 shadow-[inset_3px_0_0_var(--p-primary-color)] dark:bg-surface-800'
              : 'hover:bg-surface-100 dark:hover:bg-surface-800/60'
          "
        >
          <UserAvatar :user="user" :muted="userStatus(user) !== 'active'" />
          <span class="flex min-w-0 flex-1 flex-col gap-0.5">
            <span class="flex items-center gap-1.5">
              <b class="truncate text-[15px] text-surface-900 dark:text-surface-0">{{ fullName(user) }}</b>
              <span
                v-if="userStatus(user) !== 'active'"
                class="shrink-0 rounded-full px-2 py-px text-[11px] font-semibold"
                :class="USER_STATUS_CLASSES[userStatus(user)]"
              >
                {{ USER_STATUS_LABELS[userStatus(user)] }}
              </span>
            </span>
            <span class="truncate text-xs text-surface-600 dark:text-surface-400">{{ subtitle(user) }}</span>
          </span>
          <i class="pi pi-chevron-right text-xs text-surface-400 md:hidden" aria-hidden="true" />
        </router-link>
      </li>
    </ul>
  </div>
</template>
