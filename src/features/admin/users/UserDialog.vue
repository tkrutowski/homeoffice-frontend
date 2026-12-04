<script setup lang="ts">
  import { computed, ref, watch } from 'vue';
  import { fullName, sameKey, suggestUsername } from '@/features/admin/users/userStatus';
  import type { AdminUser, UserDialogResult } from '@/features/admin/users/types';

  /**
   * Nowy użytkownik / edycja danych. Bez hasła - nowe konto dostaje zaproszenie e-mailem (link do ustawienia hasła).
   * Login podpowiadany z imienia i nazwiska, dopóki nie zostanie zmieniony ręcznie; zajęty login / e-mail wykrywany
   * na żywo z listy (backend też odrzuca duplikat).
   */
  const visible = defineModel<boolean>('visible', { default: false });
  const props = defineProps<{ user: AdminUser | null; users: AdminUser[]; saving: boolean }>();
  const emit = defineEmits<{
    (e: 'save', result: UserDialogResult): void;
    (e: 'useExisting', user: AdminUser): void;
  }>();

  const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  const firstName = ref('');
  const lastName = ref('');
  const username = ref('');
  const email = ref('');
  const sendInvitation = ref(true);
  const copyFromUserId = ref<number | null>(null);
  const usernameTouched = ref(false);
  const submitted = ref(false);

  const isEdit = computed(() => !!props.user);

  watch(visible, open => {
    if (!open) return;
    firstName.value = props.user?.firstName ?? '';
    lastName.value = props.user?.lastName ?? '';
    username.value = props.user?.username ?? '';
    email.value = props.user?.email ?? '';
    sendInvitation.value = true;
    copyFromUserId.value = null;
    usernameTouched.value = isEdit.value;
    submitted.value = false;
  });

  watch([firstName, lastName], () => {
    if (!usernameTouched.value) username.value = suggestUsername(firstName.value, lastName.value);
  });

  const others = computed(() => props.users.filter(user => user.id !== props.user?.id));
  const usernameOwner = computed(() => others.value.find(user => sameKey(user.username, username.value)) ?? null);
  const emailOwner = computed(() => others.value.find(user => sameKey(user.email, email.value)) ?? null);
  const emailInvalid = computed(() => !EMAIL_REGEX.test(email.value.trim()));
  const usernameMissing = computed(() => !username.value.trim());

  const canSave = computed(
    () => !usernameMissing.value && !emailInvalid.value && !usernameOwner.value && !emailOwner.value && !props.saving
  );

  const copyOptions = computed(() =>
    others.value
      .map(user => ({ id: user.id, label: fullName(user) }))
      .sort((a, b) => a.label.localeCompare(b.label, 'pl'))
  );

  function save() {
    submitted.value = true;
    if (!canSave.value) return;
    emit('save', {
      draft: {
        id: props.user?.id,
        firstName: firstName.value.trim(),
        lastName: lastName.value.trim(),
        username: username.value.trim(),
        email: email.value.trim(),
      },
      sendInvitation: !isEdit.value && sendInvitation.value,
      copyFromUserId: isEdit.value ? null : copyFromUserId.value,
    });
  }

  const labelClass = 'text-sm font-semibold text-surface-800 dark:text-surface-200';
  const hintClass = 'text-xs text-surface-600 dark:text-surface-400';
  const errorClass = 'text-xs text-red-600 dark:text-red-400';
</script>

<template>
  <Dialog
    v-model:visible="visible"
    modal
    :header="isEdit ? 'Edytuj dane' : 'Nowy użytkownik'"
    :draggable="false"
    :pt="{ root: { class: 'w-[calc(100vw-2rem)] max-w-xl' } }"
  >
    <form id="user-dialog-form" class="flex flex-col gap-4" novalidate @submit.prevent="save">
      <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div class="flex flex-col gap-1.5">
          <label for="user-first-name" :class="labelClass">Imię</label>
          <InputText id="user-first-name" v-model="firstName" autocomplete="off" class="h-11" fluid />
        </div>
        <div class="flex flex-col gap-1.5">
          <label for="user-last-name" :class="labelClass">Nazwisko</label>
          <InputText id="user-last-name" v-model="lastName" autocomplete="off" class="h-11" fluid />
        </div>
      </div>

      <div class="flex flex-col gap-1.5">
        <label for="user-username" :class="labelClass">Login</label>
        <InputText
          id="user-username"
          v-model="username"
          autocomplete="off"
          class="h-11"
          :invalid="!!usernameOwner || (submitted && usernameMissing)"
          fluid
          @input="usernameTouched = true"
        />
        <span v-if="usernameOwner" :class="errorClass">Login zajęty: {{ fullName(usernameOwner) }}</span>
        <span v-else-if="submitted && usernameMissing" :class="errorClass">Podaj login.</span>
        <span v-else-if="!isEdit" :class="hintClass">Podpowiadany z imienia i nazwiska – można zmienić.</span>
      </div>

      <div class="flex flex-col gap-1.5">
        <label for="user-email" :class="labelClass">E-mail</label>
        <InputText
          id="user-email"
          v-model="email"
          type="email"
          autocomplete="off"
          class="h-11"
          :invalid="!!emailOwner || (submitted && emailInvalid)"
          fluid
        />
        <span v-if="emailOwner" class="flex flex-wrap items-center gap-x-2" :class="errorClass">
          Ten adres ma już konto: {{ fullName(emailOwner) }}
          <button
            type="button"
            class="font-semibold text-primary hover:underline"
            @click="emit('useExisting', emailOwner)"
          >
            Pokaż konto
          </button>
        </span>
        <span v-else-if="submitted && emailInvalid" :class="errorClass">Podaj poprawny adres e-mail.</span>
        <span v-else-if="!isEdit" :class="hintClass">Na ten adres pójdzie zaproszenie i linki do zmiany hasła.</span>
      </div>

      <template v-if="!isEdit">
        <div class="flex flex-col gap-1.5">
          <label for="user-copy" :class="labelClass">Uprawnienia</label>
          <Select
            v-model="copyFromUserId"
            input-id="user-copy"
            :options="copyOptions"
            option-label="label"
            option-value="id"
            placeholder="Bez uprawnień – ustawię po utworzeniu"
            show-clear
            fluid
          >
            <template #value="{ value, placeholder }">
              <span v-if="value">Jak u: {{ copyOptions.find(option => option.id === value)?.label }}</span>
              <span v-else class="text-surface-500 dark:text-surface-400">{{ placeholder }}</span>
            </template>
          </Select>
        </div>

        <label
          class="flex cursor-pointer items-start gap-3 rounded-xl border border-primary-200 bg-primary-50 px-3.5 py-3 dark:border-primary-900 dark:bg-primary-950/40"
        >
          <Checkbox v-model="sendInvitation" binary input-id="user-invite" class="mt-0.5" />
          <span class="flex flex-col gap-0.5">
            <b class="text-sm text-surface-900 dark:text-surface-0">Wyślij zaproszenie e-mailem</b>
            <span class="text-xs text-surface-700 dark:text-surface-300">
              Link do ustawienia hasła, ważny 72 h. Konto Google z tym adresem może też od razu użyć „Zaloguj się przez
              Google”.
            </span>
          </span>
        </label>
      </template>
    </form>

    <template #footer>
      <Button label="Anuluj" text severity="secondary" @click="visible = false" />
      <Button
        type="submit"
        form="user-dialog-form"
        :label="isEdit ? 'Zapisz' : sendInvitation ? 'Utwórz i wyślij zaproszenie' : 'Utwórz konto'"
        :loading="saving"
        :disabled="!!usernameOwner || !!emailOwner"
      />
    </template>
  </Dialog>
</template>
