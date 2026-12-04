<script setup lang="ts">
  import { onMounted, ref } from 'vue';
  import { useRoute, useRouter } from 'vue-router';
  import { useToast } from 'primevue/usetoast';
  import { useAuthorizationStore } from '@/stores/authorization';
  import { useEc2Control } from '@/composables/useEc2Control';
  import { useGoogleSignIn } from '@/composables/useGoogleSignIn';
  import { useWebAuthn } from '@/composables/useWebAuthn';
  import { EC2_INSTANCE_ID } from '@/config/ec2';
  import AuthLayout from '@/features/auth/AuthLayout.vue';
  import ServerStartProgress from '@/features/auth/ServerStartProgress.vue';
  import type { ServerStartPhase } from '@/features/auth/serverStart';
  import { readRedirect } from '@/features/auth/authRedirect';

  /**
   * Logowanie: login + hasło, Google, klucz dostępu. Przed każdym sposobem `ensureInstanceRunning` budzi serwer
   * (EC2) - kroki pokazujemy tylko, gdy serwer rzeczywiście trzeba było uruchomić. Po sukcesie powrót pod `?redirect=`.
   */
  const authorizationStore = useAuthorizationStore();
  const route = useRoute();
  const router = useRouter();
  const toast = useToast();
  const { ensureInstanceRunning } = useEc2Control();
  const { renderButton: renderGoogleButton } = useGoogleSignIn();
  const { isSupported: isPasskeySupported } = useWebAuthn();

  const username = ref('');
  const password = ref('');
  const googleButtonContainer = ref<HTMLElement | null>(null);

  const phase = ref<ServerStartPhase | 'idle'>('idle');
  /** Serwer był uśpiony - pokazujemy kroki uruchamiania (zwykłe logowanie kończy się na „Sprawdzam”). */
  const serverStarting = ref(false);

  onMounted(() => {
    authorizationStore.loginError = null;
    const container = googleButtonContainer.value;
    if (container) {
      // Przycisk Google ma stałą szerokość w px (maks. 400) - dopasowujemy do kolumny formularza.
      void renderGoogleButton(container, handleGoogleCredential, { width: Math.min(400, container.clientWidth) });
    }
  });

  async function withEc2AndLogin(performLogin: () => Promise<boolean>) {
    authorizationStore.loginError = null;
    phase.value = 'checking';
    serverStarting.value = false;
    try {
      await ensureInstanceRunning(EC2_INSTANCE_ID, {
        onPhase: p => {
          phase.value = p;
          if (p !== 'checking') serverStarting.value = true;
        },
        waitForAppPing: async () => {
          await authorizationStore.testPing();
        },
      });
      phase.value = 'logging_in';
      if (await performLogin()) {
        await router.replace(readRedirect(route.query));
      }
    } catch (err) {
      toast.add({
        severity: 'error',
        summary: 'Serwer',
        detail: err instanceof Error ? err.message : 'Nie udało się uruchomić serwera.',
        life: 5000,
      });
    } finally {
      phase.value = 'idle';
      serverStarting.value = false;
    }
  }

  const login = () => withEc2AndLogin(() => authorizationStore.login(username.value, password.value));
  const handleGoogleCredential = (idToken: string) =>
    withEc2AndLogin(() => authorizationStore.loginWithGoogle(idToken));
  const loginWithPasskey = () => withEc2AndLogin(() => authorizationStore.loginWithPasskey());
</script>

<template>
  <AuthLayout>
    <form class="flex flex-col gap-4.5" novalidate @submit.prevent="login">
      <h1 class="m-0 text-2xl font-bold text-surface-900 dark:text-surface-0 lg:text-[28px]">Zaloguj się</h1>

      <Message v-if="authorizationStore.loginError" severity="error" icon="pi pi-exclamation-circle" role="alert">
        {{ authorizationStore.loginError }}
      </Message>

      <ServerStartProgress v-if="serverStarting && phase !== 'idle'" :phase="phase as ServerStartPhase" with-login />

      <div class="flex flex-col gap-1.5">
        <label for="username" class="text-sm font-semibold text-surface-800 dark:text-surface-200">Login</label>
        <InputText
          id="username"
          v-model="username"
          autocomplete="username"
          required
          class="h-12"
          :invalid="!!authorizationStore.loginError"
          :disabled="phase !== 'idle'"
          fluid
        />
      </div>

      <div class="flex flex-col gap-1.5">
        <span class="flex items-baseline justify-between">
          <label for="password" class="text-sm font-semibold text-surface-800 dark:text-surface-200">Hasło</label>
          <router-link
            :to="{ name: 'ForgotPassword' }"
            class="py-1 text-[13px] font-semibold text-primary hover:underline"
          >
            Nie pamiętam hasła
          </router-link>
        </span>
        <Password
          v-model="password"
          input-id="password"
          toggle-mask
          required
          autocomplete="current-password"
          :feedback="false"
          :invalid="!!authorizationStore.loginError"
          :disabled="phase !== 'idle'"
          :pt="{ pcInputText: { root: { class: 'h-12' } } }"
          fluid
        />
      </div>

      <Button
        type="submit"
        :label="phase === 'idle' ? 'Zaloguj' : 'Logowanie…'"
        :loading="phase !== 'idle'"
        class="h-12 text-base font-bold"
      />

      <div class="flex items-center gap-3">
        <span class="h-px flex-1 bg-surface-200 dark:bg-surface-700" />
        <span class="text-sm text-surface-600 dark:text-surface-400">lub</span>
        <span class="h-px flex-1 bg-surface-200 dark:bg-surface-700" />
      </div>

      <div ref="googleButtonContainer" class="flex min-h-10 w-full justify-center" />

      <template v-if="isPasskeySupported">
        <Button
          type="button"
          label="Zaloguj kluczem dostępu"
          icon="pi pi-key"
          severity="secondary"
          outlined
          class="h-12"
          :disabled="phase !== 'idle'"
          @click="loginWithPasskey"
        />
        <span class="-mt-2.5 text-center text-xs text-surface-600 dark:text-surface-400">
          Odcisk palca, Face ID lub Windows Hello
        </span>
      </template>
    </form>
  </AuthLayout>
</template>
