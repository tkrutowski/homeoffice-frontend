<script setup lang="ts">
  import { computed, ref } from 'vue';
  import AuthLayout from '@/features/auth/AuthLayout.vue';
  import { requestPasswordReset } from '@/features/account/password/api/passwordApi';

  const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  const email = ref('');
  const submitted = ref(false);
  const loading = ref(false);
  const done = ref(false);

  const emailInvalid = computed(() => submitted.value && !EMAIL_REGEX.test(email.value.trim()));

  async function send() {
    submitted.value = true;
    if (!EMAIL_REGEX.test(email.value.trim())) {
      return;
    }
    loading.value = true;
    try {
      await requestPasswordReset(email.value.trim());
    } catch {
      // Celowo ignorujemy wynik - UI nie może zdradzać, czy konto istnieje.
    } finally {
      loading.value = false;
      done.value = true;
    }
  }
</script>

<template>
  <AuthLayout>
    <div class="flex flex-col gap-4.5">
      <h1 class="m-0 text-2xl font-bold text-surface-900 dark:text-surface-0 lg:text-[28px]">Nie pamiętasz hasła?</h1>

      <template v-if="done">
        <Message severity="success" icon="pi pi-envelope">
          Jeśli adres <b>{{ email.trim() }}</b> jest przypisany do konta, wysłaliśmy na niego link do ustawienia nowego
          hasła.
        </Message>
        <p class="m-0 text-sm text-surface-600 dark:text-surface-400">
          Nie widzisz wiadomości? Sprawdź folder ze spamem albo
          <button type="button" class="font-semibold text-primary hover:underline" @click="done = false">
            wyślij ponownie
          </button>
          .
        </p>
      </template>

      <form v-else class="flex flex-col gap-4.5" novalidate @submit.prevent="send">
        <p class="m-0 text-[15px] text-surface-600 dark:text-surface-400">
          Podaj e-mail przypisany do konta – wyślemy link do ustawienia nowego hasła.
        </p>
        <div class="flex flex-col gap-1.5">
          <label for="email" class="text-sm font-semibold text-surface-800 dark:text-surface-200">E-mail</label>
          <InputText
            id="email"
            v-model="email"
            type="email"
            autocomplete="email"
            class="h-12"
            :invalid="emailInvalid"
            :aria-describedby="emailInvalid ? 'email-error' : undefined"
            fluid
          />
          <small v-if="emailInvalid" id="email-error" class="text-sm text-red-600 dark:text-red-400">
            Podaj poprawny adres e-mail.
          </small>
        </div>
        <Button type="submit" label="Wyślij link" :loading="loading" class="h-12 text-base font-bold" />
      </form>

      <router-link
        :to="{ name: 'login' }"
        class="flex items-center gap-2 self-start py-2 text-sm font-semibold text-primary hover:underline"
      >
        <i class="pi pi-arrow-left text-xs" aria-hidden="true" />
        Wróć do logowania
      </router-link>
    </div>
  </AuthLayout>
</template>
