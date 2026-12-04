<script setup lang="ts">
  import { computed, ref } from 'vue';
  import { useRoute } from 'vue-router';
  import type { AxiosError } from 'axios';
  import AuthLayout from '@/features/auth/AuthLayout.vue';
  import PasswordRequirements from '@/features/account/password/PasswordRequirements.vue';
  import { PASSWORD_STRENGTH_REGEX, resetPassword } from '@/features/account/password/api/passwordApi';
  import type { ResponseData } from '@/types/User';

  const route = useRoute();
  const token = computed(() => {
    const value = route.query.token;
    return typeof value === 'string' ? value : '';
  });

  const newPassword = ref('');
  const confirmPassword = ref('');
  const submitted = ref(false);
  const loading = ref(false);
  const done = ref(false);
  const passwordError = ref<string | null>(null);
  const tokenError = ref<string | null>(null);

  const weak = computed(() => !PASSWORD_STRENGTH_REGEX.test(newPassword.value));
  const mismatch = computed(
    () => submitted.value && newPassword.value.length > 0 && confirmPassword.value !== newPassword.value
  );

  async function save() {
    submitted.value = true;
    passwordError.value = null;
    if (weak.value || confirmPassword.value !== newPassword.value) {
      return;
    }
    loading.value = true;
    try {
      await resetPassword(token.value, newPassword.value);
      done.value = true;
    } catch (reason) {
      const error = reason as AxiosError<ResponseData>;
      const message = error.response?.data?.message;
      if (error.response?.status === 400 && message?.includes('Hasło musi mieć co najmniej')) {
        passwordError.value = message;
      } else if (error.response?.status === 400) {
        tokenError.value = message || 'Link do resetu hasła jest nieprawidłowy lub wygasł.';
      } else {
        passwordError.value = 'Nie udało się zmienić hasła. Spróbuj ponownie za chwilę.';
      }
    } finally {
      loading.value = false;
    }
  }
</script>

<template>
  <AuthLayout>
    <div class="flex flex-col gap-4.5">
      <h1 class="m-0 text-2xl font-bold text-surface-900 dark:text-surface-0 lg:text-[28px]">Nowe hasło</h1>

      <!-- brak tokenu w adresie albo token nieprawidłowy / wygasły / zużyty -->
      <template v-if="!token || tokenError">
        <Message severity="error" icon="pi pi-link">
          {{ tokenError ?? 'Ten link jest nieprawidłowy.' }}
        </Message>
        <Button as="router-link" :to="{ name: 'ForgotPassword' }" label="Wyślij nowy link" class="h-12 self-start" />
      </template>

      <!-- sukces (bez automatycznego logowania) -->
      <template v-else-if="done">
        <Message severity="success" icon="pi pi-check-circle">Hasło zostało zmienione.</Message>
        <Button
          as="router-link"
          :to="{ name: 'login' }"
          label="Przejdź do logowania"
          class="h-12 text-base font-bold"
        />
      </template>

      <form v-else class="flex flex-col gap-4.5" novalidate @submit.prevent="save">
        <Message v-if="passwordError" severity="error" icon="pi pi-exclamation-circle" role="alert">
          {{ passwordError }}
        </Message>

        <div class="flex flex-col gap-1.5">
          <label for="new-password" class="text-sm font-semibold text-surface-800 dark:text-surface-200">
            Nowe hasło
          </label>
          <Password
            v-model="newPassword"
            input-id="new-password"
            toggle-mask
            autocomplete="new-password"
            :feedback="false"
            :invalid="(submitted && weak) || !!passwordError"
            :pt="{ pcInputText: { root: { class: 'h-12' } } }"
            fluid
            @update:model-value="passwordError = null"
          />
          <PasswordRequirements :password="newPassword" :show-errors="submitted" class="mt-1" />
        </div>

        <div class="flex flex-col gap-1.5">
          <label for="confirm-password" class="text-sm font-semibold text-surface-800 dark:text-surface-200">
            Powtórz nowe hasło
          </label>
          <Password
            v-model="confirmPassword"
            input-id="confirm-password"
            toggle-mask
            autocomplete="new-password"
            :feedback="false"
            :invalid="mismatch"
            :pt="{ pcInputText: { root: { class: 'h-12' } } }"
            fluid
          />
          <small v-if="mismatch" class="text-sm text-red-600 dark:text-red-400">Hasła nie są identyczne.</small>
        </div>

        <Button type="submit" label="Zmień hasło" :loading="loading" class="h-12 text-base font-bold" />
      </form>

      <router-link
        v-if="!done"
        :to="{ name: 'login' }"
        class="flex items-center gap-2 self-start py-2 text-sm font-semibold text-primary hover:underline"
      >
        <i class="pi pi-arrow-left text-xs" aria-hidden="true" />
        Wróć do logowania
      </router-link>
    </div>
  </AuthLayout>
</template>
