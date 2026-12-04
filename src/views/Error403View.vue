<script setup lang="ts">
  import { useRouter } from 'vue-router';
  import MainPageShell from '@/components/layout/MainPageShell.vue';

  /** Brak uprawnień (403 z `http-common`) - w ramach aplikacji: nagłówek / pasek na telefonie zostają. */
  const router = useRouter();

  // Wejście wprost (bez poprzedniej strony w aplikacji) - „Wstecz” prowadzi na stronę główną.
  function back() {
    if (window.history.state?.back) router.back();
    else void router.push({ name: 'Home' });
  }
</script>

<template>
  <MainPageShell>
    <div class="flex flex-1 items-center justify-center px-5 py-10">
      <div class="flex w-full max-w-md flex-col items-center gap-4 text-center">
        <span
          class="flex h-16 w-16 items-center justify-center rounded-2xl bg-primary-50 text-primary dark:bg-primary-950"
        >
          <i class="pi pi-lock text-3xl" aria-hidden="true" />
        </span>
        <h1 class="m-0 text-2xl font-bold text-surface-900 dark:text-surface-0">Brak dostępu do tej strony</h1>
        <p class="m-0 text-[15px] text-surface-600 dark:text-surface-400">
          Twoje konto nie ma uprawnień do tego modułu. Jeśli go potrzebujesz, poproś administratora o dostęp.
        </p>
        <div class="mt-2 flex w-full flex-col gap-2.5 sm:w-auto sm:flex-row">
          <Button as="router-link" :to="{ name: 'Home' }" label="Strona główna" icon="pi pi-home" class="h-11" />
          <Button label="Wstecz" icon="pi pi-arrow-left" severity="secondary" outlined class="h-11" @click="back" />
        </div>
      </div>
    </div>
  </MainPageShell>
</template>
