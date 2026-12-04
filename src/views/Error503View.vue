<script setup lang="ts">
  import { onMounted, ref } from 'vue';
  import { useRoute, useRouter } from 'vue-router';
  import { useToast } from 'primevue/usetoast';
  import { useEc2Control } from '@/composables/useEc2Control';
  import { EC2_CONTROL_ENABLED, EC2_INSTANCE_ID } from '@/config/ec2';
  import { useAuthorizationStore } from '@/stores/authorization';
  import AuthLayout from '@/features/auth/AuthLayout.vue';
  import ServerStartProgress from '@/features/auth/ServerStartProgress.vue';
  import type { ServerStartPhase } from '@/features/auth/serverStart';

  /**
   * Serwer niedostępny (503 z `http-common`): budzi EC2 i wraca pod `?redirectTo=`. Bez nagłówka aplikacji
   * (meta `authPage`) - przy uśpionym serwerze dzwonek i profil i tak nie odpowiadają.
   */
  const route = useRoute();
  const router = useRouter();
  const toast = useToast();
  const authStore = useAuthorizationStore();
  const { ensureInstanceRunning } = useEc2Control();

  const phase = ref<ServerStartPhase>('checking');

  function redirectTarget(): string {
    const value = route.query.redirectTo;
    return typeof value === 'string' && value.startsWith('/') && !value.startsWith('//') ? value : '/';
  }

  onMounted(async () => {
    if (!EC2_CONTROL_ENABLED) {
      void router.replace({ name: 'Home' });
      return;
    }
    try {
      await ensureInstanceRunning(EC2_INSTANCE_ID, {
        onPhase: p => {
          phase.value = p;
        },
        waitForAppPing: async () => {
          await authStore.testPing();
        },
      });
      void router.replace(redirectTarget());
    } catch (err) {
      toast.add({
        severity: 'error',
        summary: 'Serwer niedostępny',
        detail: err instanceof Error ? err.message : 'Nie udało się uruchomić serwera.',
        life: 5000,
      });
      void router.replace({ name: 'Home' });
    }
  });
</script>

<template>
  <AuthLayout>
    <div class="flex flex-col gap-4.5">
      <h1 class="m-0 text-2xl font-bold text-surface-900 dark:text-surface-0 lg:text-[28px]">Chwileczkę…</h1>
      <p class="m-0 text-[15px] text-surface-600 dark:text-surface-400">
        Po uruchomieniu serwera wrócisz automatycznie do strony, na której byłeś.
      </p>
      <ServerStartProgress :phase="phase" />
    </div>
  </AuthLayout>
</template>
