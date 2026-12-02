import { computed, ref, watch } from 'vue';
import { useAuthorizationStore } from '@/stores/authorization';
import { useMyProfileQuery } from '@/features/account/profile/queries/useProfileQueries';
import { UtilsService } from '@/service/UtilsService';

/**
 * Dane do plakietki zalogowanego użytkownika (imię i nazwisko, e-mail, inicjały, awatar Google).
 * Używane w `TheHeader` i w mobilnych paskach modułów - ten sam `queryKey`, więc bez dodatkowych zapytań.
 */
export function useUserBadge() {
  const authStore = useAuthorizationStore();
  const profileQuery = useMyProfileQuery(computed(() => authStore.isAuthenticatedOrToken));

  const fullName = computed(() => {
    const profile = profileQuery.data.value;
    if (profile?.firstName || profile?.lastName) {
      return `${profile.firstName} ${profile.lastName}`.trim();
    }
    return authStore.username;
  });

  const initials = computed(() => {
    const profile = profileQuery.data.value;
    if (profile?.firstName || profile?.lastName) {
      return `${profile.firstName?.[0] ?? ''}${profile.lastName?.[0] ?? ''}`.toUpperCase();
    }
    return authStore.username.slice(0, 2).toUpperCase();
  });

  // Badge 40px (h-10 w-10) - x2 dla ekranów retina
  const avatarUrl = computed(() => UtilsService.googleAvatarUrl(profileQuery.data.value?.avatarUrl, 80));
  const avatarLoadFailed = ref(false);
  watch(avatarUrl, () => {
    avatarLoadFailed.value = false;
  });
  const showAvatarImage = computed(() => !!avatarUrl.value && !avatarLoadFailed.value);

  const email = computed(() => profileQuery.data.value?.email ?? '');

  return {
    fullName,
    email,
    initials,
    avatarUrl,
    showAvatarImage,
    onAvatarError: () => {
      avatarLoadFailed.value = true;
    },
  };
}
