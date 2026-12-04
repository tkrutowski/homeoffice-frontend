<script setup lang="ts">
  import { computed, ref } from 'vue';
  import { useRouter } from 'vue-router';
  import { useToast } from 'primevue/usetoast';
  import MainPageShell from '@/components/layout/MainPageShell.vue';
  import AdminSectionBar from '@/features/admin/_shared/AdminSectionBar.vue';
  import UserList from '@/features/admin/users/UserList.vue';
  import UserDetail from '@/features/admin/users/UserDetail.vue';
  import UserDialog from '@/features/admin/users/UserDialog.vue';
  import { useAdminUsersQuery } from '@/features/admin/users/queries/useUsersQueries';
  import {
    useCreateAdminUserMutation,
    useDeleteAdminUserMutation,
    useUpdateAdminUserMutation,
  } from '@/features/admin/users/queries/useUsersMutations';
  import { fullName } from '@/features/admin/users/userStatus';
  import type { AdminUser, UserDialogResult } from '@/features/admin/users/types';
  import { useMyProfileQuery } from '@/features/account/profile/queries/useProfileQueries';
  import { useMediaQuery } from '@/composables/useMediaQuery';
  import { UtilsService } from '@/service/UtilsService';

  /**
   * Użytkownicy i uprawnienia (ROLE_ADMIN). Trasa `Users` = lista, `UserDetail` (`/admin/users/:id`) = wybrane konto.
   * Komputer: lista + konto obok; telefon: lista albo konto (pasek „←” z `AppMobileTopBar`, meta `mobileTitle`).
   * Konta zakłada tylko administrator - nowe dostaje zaproszenie e-mailem zamiast hasła.
   */
  const props = defineProps<{ id?: string }>();

  const router = useRouter();
  const toast = useToast();
  const isWide = useMediaQuery('(min-width: 768px)');

  const usersQuery = useAdminUsersQuery();
  const users = computed<AdminUser[]>(() => usersQuery.data.value ?? []);
  const profileQuery = useMyProfileQuery();

  const selectedId = computed(() => {
    const id = Number(props.id);
    return Number.isFinite(id) && id > 0 ? id : null;
  });
  const selected = computed(() => users.value.find(user => user.id === selectedId.value) ?? null);
  const showList = computed(() => isWide.value || !selectedId.value);

  //
  // NOWY / EDYCJA
  //
  const createMutation = useCreateAdminUserMutation();
  const updateMutation = useUpdateAdminUserMutation();
  const deleteMutation = useDeleteAdminUserMutation();

  const showDialog = ref(false);
  const editingUser = ref<AdminUser | null>(null);
  const saving = computed(() => createMutation.isPending.value || updateMutation.isPending.value);

  function addUser() {
    editingUser.value = null;
    showDialog.value = true;
  }
  function editUser(user: AdminUser) {
    editingUser.value = user;
    showDialog.value = true;
  }

  async function submitUser(result: UserDialogResult) {
    const name = fullName({ ...result.draft });
    try {
      if (result.draft.id) {
        await updateMutation.mutateAsync(result.draft);
        toast.add({ severity: 'success', summary: 'Konto', detail: `Zapisano dane: ${name}`, life: 3000 });
        showDialog.value = false;
        return;
      }
      const created = await createMutation.mutateAsync(result);
      showDialog.value = false;
      toast.add({
        severity: 'success',
        summary: 'Nowe konto',
        detail: result.sendInvitation
          ? `Utworzono konto ${name}, zaproszenie wysłane na ${result.draft.email}`
          : `Utworzono konto ${name}`,
        life: 5000,
      });
      if (created?.id) void router.push({ name: 'UserDetail', params: { id: created.id } });
    } catch (error) {
      toast.add({
        severity: 'error',
        summary: 'Błąd',
        detail: UtilsService.getApiErrorMessage(error, `Nie udało się zapisać konta: ${name}`),
        life: 5000,
      });
    }
  }

  function openExisting(user: AdminUser) {
    showDialog.value = false;
    void router.push({ name: 'UserDetail', params: { id: user.id } });
  }

  //
  // USUWANIE
  //
  const userToDelete = ref<AdminUser | null>(null);
  const showDeleteDialog = computed({
    get: () => !!userToDelete.value,
    set: value => {
      if (!value) userToDelete.value = null;
    },
  });

  async function confirmDelete() {
    const user = userToDelete.value;
    if (!user) return;
    try {
      await deleteMutation.mutateAsync(user.id);
      userToDelete.value = null;
      toast.add({ severity: 'success', summary: 'Konto', detail: `Usunięto konto: ${fullName(user)}`, life: 3000 });
      void router.push({ name: 'Users' });
    } catch (error) {
      // 423 z backendu: użytkownik ma dane w modułach - komunikat podpowiada wyłączenie konta.
      toast.add({
        severity: 'error',
        summary: 'Nie można usunąć',
        detail: UtilsService.getApiErrorMessage(error, `Nie udało się usunąć konta: ${fullName(user)}`),
        life: 6000,
      });
    }
  }
</script>

<template>
  <UserDialog
    v-model:visible="showDialog"
    :user="editingUser"
    :users="users"
    :saving="saving"
    @save="submitUser"
    @use-existing="openExisting"
  />
  <Dialog
    v-model:visible="showDeleteDialog"
    modal
    header="Usunąć konto?"
    :draggable="false"
    :pt="{ root: { class: 'w-[calc(100vw-2rem)] max-w-md' } }"
  >
    <p class="m-0 text-surface-700 dark:text-surface-200">
      Konto
      <strong class="text-surface-900 dark:text-surface-0">{{ userToDelete ? fullName(userToDelete) : '' }}</strong>
      zostanie usunięte na stałe. Jeśli ta osoba ma dane w modułach (finanse, biblioteka…), usunięcie się nie uda –
      wtedy wyłącz konto.
    </p>
    <template #footer>
      <Button label="Anuluj" text severity="secondary" @click="userToDelete = null" />
      <Button
        label="Usuń konto"
        icon="pi pi-trash"
        severity="danger"
        :loading="deleteMutation.isPending.value"
        @click="confirmDelete"
      />
    </template>
  </Dialog>

  <MainPageShell :scroll-default-slot="!isWide">
    <template #top>
      <AdminSectionBar />
    </template>

    <div class="flex min-h-0 flex-1 md:grid md:grid-cols-[22rem_minmax(0,1fr)] xl:grid-cols-[25rem_minmax(0,1fr)]">
      <aside
        v-if="showList"
        aria-label="Lista użytkowników"
        class="flex min-h-0 w-full flex-col md:overflow-y-auto md:border-r md:border-surface-200 md:bg-surface-50 dark:md:border-surface-800 dark:md:bg-surface-950"
      >
        <UserList :users="users" :loading="usersQuery.isPending.value" :selected-id="selectedId" @add="addUser" />
      </aside>

      <main v-if="isWide || selectedId" class="min-h-0 w-full min-w-0 md:overflow-y-auto">
        <UserDetail
          v-if="selected"
          :key="selected.id"
          :user="selected"
          :is-self="selected.id === profileQuery.data.value?.id"
          @edit="editUser"
          @delete="userToDelete = $event"
        />
        <p v-else-if="selectedId && usersQuery.isPending.value" class="p-8 text-surface-600 dark:text-surface-400">
          Wczytywanie…
        </p>
        <p v-else-if="selectedId" class="p-8 text-surface-600 dark:text-surface-400">Nie znaleziono użytkownika.</p>
        <div
          v-else
          class="flex h-full flex-col items-center justify-center gap-2 p-8 text-center text-surface-600 dark:text-surface-400"
        >
          <i class="pi pi-users text-3xl" aria-hidden="true" />
          <p class="m-0">Wybierz osobę z listy, aby zobaczyć jej konto i uprawnienia.</p>
        </div>
      </main>
    </div>
  </MainPageShell>
</template>
