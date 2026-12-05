import { computed, onMounted, ref, toValue, type MaybeRefOrGetter } from 'vue';
import { useAuthorizationStore } from '@/stores/authorization';
import { useUsersStore } from '@/stores/users';
import { useMyProfileQuery } from '@/features/account/profile/queries/useProfileQueries';

export interface FinancePersonOption {
  id: number;
  label: string;
}

/**
 * Osoba, której dane pokazuje widok Finansów. Domyślnie zalogowany; przy uprawnieniach do danych wszystkich
 * (`canViewOthers` - zależy od widoku, np. *_READ_ALL) pigułki z wyborem innej osoby (`FinancePersonPills`).
 */
export function useFinancePerson(
  canViewOthers: MaybeRefOrGetter<boolean>,
  config: {
    /** Klucz `sessionStorage` - wybrana osoba przetrwa przejście do formularza i powrót. */
    storageKey?: string;
  } = {}
) {
  const authStore = useAuthorizationStore();
  const usersStore = useUsersStore();
  // Ten sam klucz co plakietka konta (`useUserBadge`) - bez dodatkowego zapytania.
  const profileQuery = useMyProfileQuery(computed(() => authStore.isAuthenticatedOrToken));

  const myId = computed<number | null>(() => profileQuery.data.value?.id ?? usersStore.loggedUserName?.id ?? null);
  const stored = config.storageKey ? Number(sessionStorage.getItem(config.storageKey)) : NaN;
  const selectedId = ref<number | null>(Number.isFinite(stored) && stored > 0 ? stored : null);
  const showPills = computed(() => toValue(canViewOthers) && usersStore.userNames.length > 1);

  /** Id osoby do zapytań; bez uprawnień zawsze zalogowany. */
  const personId = computed<number | null>(() =>
    toValue(canViewOthers) && selectedId.value != null ? selectedId.value : myId.value
  );
  const isMe = computed(() => personId.value != null && personId.value === myId.value);

  const options = computed<FinancePersonOption[]>(() => {
    const me = myId.value;
    const others = usersStore.userNames
      .filter(user => user.id !== me)
      .map(user => ({ id: user.id, label: user.firstName || `${user.lastName}` }))
      .sort((a, b) => a.label.localeCompare(b.label, 'pl'));
    return me == null ? others : [{ id: me, label: 'Moje' }, ...others];
  });

  function select(id: number) {
    selectedId.value = id === myId.value ? null : id;
    if (!config.storageKey) return;
    if (selectedId.value == null) sessionStorage.removeItem(config.storageKey);
    else sessionStorage.setItem(config.storageKey, String(selectedId.value));
  }

  onMounted(() => {
    if (toValue(canViewOthers) && usersStore.userNames.length === 0) void usersStore.getUserNamesFromDb();
  });

  return { myId, personId, isMe, options, showPills, select };
}
