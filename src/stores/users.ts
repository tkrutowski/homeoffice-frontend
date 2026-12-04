import { defineStore } from 'pinia';
import httpCommon from '@/config/http-common';
import type { UserName, SelfUser } from '@/types/User';

/**
 * Lekkie dane użytkowników dla modułów (Finanse, Urządzenia): lista imion (`GET /v1/user/names`, każdy zalogowany)
 * i „ja” (`GET /v1/user/me`). Administracja kontami i uprawnieniami: `features/admin/users` (TanStack Query).
 */
export const useUsersStore = defineStore('user', {
  state: () => ({
    loadingUserNames: false,
    loadingLoggedUserName: false,
    /** Lekka lista wszystkich userów (GET /v1/user/names) — dostępna dla każdego zalogowanego, bez ROLE_ADMIN. */
    userNames: [] as UserName[],
    /** Dane zalogowanego użytkownika (GET /v1/user/me) — do ustalenia „siebie” bez pełnej listy userów. */
    loggedUserName: null as SelfUser | null,
  }),

  actions: {
    //
    //GET USER NAME by id (z lekkiej listy userNames)
    //
    getUserName(idUser: number): UserName | null {
      return this.userNames.find((user: UserName) => user.id === idUser) ?? null;
    },
    //
    //GET USER FULL NAME (z lekkiej listy userNames)
    //
    getUserNameFullName(idUser: number): string {
      const user = this.userNames.find(user => user.id === idUser);
      return user ? user.firstName + ' ' + user.lastName : 'Brak danych';
    },
    //
    //GET USER NAMES (lekka lista, dostępna dla każdego zalogowanego — bez ROLE_ADMIN)
    //
    async getUserNamesFromDb(): Promise<void> {
      this.loadingUserNames = true;
      try {
        const response = await httpCommon.get(`/v1/user/names`);
        this.userNames = response.data;
      } finally {
        this.loadingUserNames = false;
      }
    },
    //
    //GET LOGGED USER (self-service, bez ROLE_ADMIN) — do ustalenia „siebie” bez pełnej listy userów
    //
    async getLoggedUserNameFromDb(): Promise<SelfUser> {
      this.loadingLoggedUserName = true;
      try {
        const response = await httpCommon.get(`/v1/user/me`);
        const me: SelfUser = {
          id: response.data.id,
          firstName: response.data.firstName,
          lastName: response.data.lastName,
          username: response.data.username,
        };
        this.loggedUserName = me;
        return me;
      } finally {
        this.loadingLoggedUserName = false;
      }
    },
  },
});
