<script setup lang="ts">
  import { computed } from 'vue';
  import { useToast } from 'primevue/usetoast';
  import { useRolesQuery, useUserPrivilegesQuery } from '@/features/admin/users/queries/useUsersQueries';
  import {
    useAddUserRoleMutation,
    useRemoveUserRoleMutation,
    useUpdatePrivilegeMutation,
  } from '@/features/admin/users/queries/useUsersMutations';
  import {
    fromLevel,
    PRIVILEGE_COLUMNS,
    PRIVILEGE_LEVEL_OPTIONS,
    ROLE_GROUP_ORDER,
    roleInfo,
    toLevel,
    type PrivilegeColumn,
    type PrivilegeLevel,
    type RoleInfo,
  } from '@/features/admin/users/privileges';
  import type { AdminPrivilege, AdminRole } from '@/features/admin/users/types';
  import { UtilsService } from '@/service/UtilsService';

  /**
   * Uprawnienia użytkownika (wariant A): każda rola - przełącznik dostępu, a dla ról z poziomami trzy grupy
   * Odczyt / Zapis / Usuwanie: Brak · Własne · Wszystkie. Każda zmiana zapisuje się od razu.
   */
  const props = defineProps<{
    userId: number;
    /** Własne konto administratora - nie można odebrać sobie roli Administratora. */
    isSelf: boolean;
  }>();

  const toast = useToast();
  const rolesQuery = useRolesQuery();
  const privilegesQuery = useUserPrivilegesQuery(() => props.userId);
  const addRole = useAddUserRoleMutation();
  const removeRole = useRemoveUserRoleMutation();
  const updatePrivilege = useUpdatePrivilegeMutation();

  interface RoleRow {
    role: AdminRole;
    info: RoleInfo;
    privilege: AdminPrivilege | null;
  }

  const groups = computed(() => {
    const privileges = privilegesQuery.data.value ?? [];
    const rows: RoleRow[] = (rolesQuery.data.value ?? []).map(role => ({
      role,
      info: roleInfo(role.name),
      privilege: privileges.find(privilege => privilege.role.id === role.id) ?? null,
    }));
    return ROLE_GROUP_ORDER.map(name => ({ name, rows: rows.filter(row => row.info.group === name) })).filter(
      group => group.rows.length
    );
  });

  const loading = computed(() => rolesQuery.isPending.value || privilegesQuery.isPending.value);
  const busyRoleId = computed(() =>
    addRole.isPending.value
      ? addRole.variables.value?.roleId
      : removeRole.isPending.value
        ? removeRole.variables.value?.roleId
        : null
  );

  function showError(error: unknown, fallback: string) {
    toast.add({
      severity: 'error',
      summary: 'Uprawnienia',
      detail: UtilsService.getApiErrorMessage(error, fallback),
      life: 5000,
    });
  }

  async function toggleRole(row: RoleRow, on: boolean) {
    try {
      if (on) {
        await addRole.mutateAsync({ userId: props.userId, roleId: row.role.id, withLevels: row.info.hasLevels });
      } else {
        await removeRole.mutateAsync({ userId: props.userId, roleId: row.role.id });
      }
    } catch (error) {
      showError(error, `Nie udało się ${on ? 'nadać' : 'odebrać'} dostępu: ${row.info.label}`);
    }
  }

  // Zaznaczony poziom w kolorze primary (jak w projekcie). Domyślny styl motywu daje w ciemnym motywie
  // jasną etykietę na jasnym tle, więc nadpisujemy tło (`before:`) i tekst tylko tutaj.
  const levelPt = {
    pcToggleButton: {
      root: {
        class:
          'px-3 py-1.5 text-sm [&.p-togglebutton-checked]:text-primary-contrast! [&.p-togglebutton-checked]:font-semibold [&.p-togglebutton-checked]:before:bg-primary!',
      },
    },
  };

  function setLevel(privilege: AdminPrivilege, column: PrivilegeColumn, level: PrivilegeLevel | null) {
    if (level === null) return;
    updatePrivilege.mutate(
      { ...privilege, [column]: fromLevel(column, level) },
      { onError: error => showError(error, 'Nie udało się zmienić uprawnień.') }
    );
  }
</script>

<template>
  <section
    aria-labelledby="privileges-heading"
    class="flex flex-col rounded-2xl border border-surface-200 bg-surface-0 p-4 dark:border-surface-700 dark:bg-surface-900 md:p-5"
  >
    <div class="mb-1 flex flex-col gap-1 lg:flex-row lg:items-baseline lg:justify-between">
      <h2 id="privileges-heading" class="m-0 text-base font-bold text-surface-900 dark:text-surface-0">Uprawnienia</h2>
      <span class="text-xs text-surface-600 dark:text-surface-400">
        Własne – tylko swoje wpisy · Wszystkie – także innych użytkowników · zmiany zapisują się od razu
      </span>
    </div>

    <div v-if="loading" class="flex flex-col gap-2 pt-3">
      <Skeleton v-for="n in 5" :key="n" height="3rem" />
    </div>

    <template v-else>
      <div
        class="mt-2 hidden grid-cols-[18rem_repeat(3,minmax(0,1fr))] gap-3 text-xs font-semibold uppercase tracking-wider text-surface-600 dark:text-surface-400 xl:grid"
        aria-hidden="true"
      >
        <span />
        <span v-for="column in PRIVILEGE_COLUMNS" :key="column.key">{{ column.label }}</span>
      </div>

      <template v-for="group in groups" :key="group.name">
        <h3 class="m-0 pb-1 pt-4 text-[13px] font-bold text-primary-700 dark:text-primary-300">{{ group.name }}</h3>
        <div
          v-for="row in group.rows"
          :key="row.role.id"
          class="grid grid-cols-1 gap-3 border-b border-surface-200 py-3 last:border-b-0 dark:border-surface-700 xl:min-h-13 xl:grid-cols-[18rem_repeat(3,minmax(0,1fr))] xl:items-center xl:py-1.5"
        >
          <label class="flex cursor-pointer items-center gap-3">
            <ToggleSwitch
              :model-value="!!row.privilege"
              :disabled="busyRoleId === row.role.id || (isSelf && row.role.name === 'ROLE_ADMIN')"
              :aria-label="row.info.label"
              @update:model-value="toggleRole(row, $event)"
            />
            <span class="flex min-w-0 flex-col">
              <b class="text-sm text-surface-900 dark:text-surface-0">{{ row.info.label }}</b>
              <span class="text-xs text-surface-600 dark:text-surface-400">
                {{
                  isSelf && row.role.name === 'ROLE_ADMIN'
                    ? 'nie możesz odebrać tej roli samemu sobie'
                    : row.info.description
                }}
              </span>
            </span>
          </label>

          <template v-if="row.privilege && row.info.hasLevels">
            <div v-for="column in PRIVILEGE_COLUMNS" :key="column.key" class="flex items-center gap-3 pl-14 xl:pl-0">
              <span class="w-18 shrink-0 text-xs text-surface-600 dark:text-surface-400 xl:hidden">{{
                column.label
              }}</span>
              <SelectButton
                :model-value="toLevel(row.privilege[column.key])"
                :options="PRIVILEGE_LEVEL_OPTIONS"
                option-label="label"
                option-value="value"
                :allow-empty="false"
                :aria-label="`${row.info.label} – ${column.label}`"
                :pt="levelPt"
                @update:model-value="setLevel(row.privilege, column.key, $event)"
              />
            </div>
          </template>
          <span
            v-else-if="!row.privilege && row.info.hasLevels"
            class="pl-14 text-[13px] text-surface-500 dark:text-surface-400 xl:col-span-3 xl:pl-0"
          >
            brak dostępu – włącz, aby nadać
          </span>
        </div>
      </template>
    </template>
  </section>
</template>
