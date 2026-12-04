<script setup lang="ts">
  import { computed, onMounted, onUnmounted, ref } from 'vue';
  import type { ServerStartPhase } from '@/features/auth/serverStart';

  /**
   * Kroki uruchamiania uśpionego serwera (EC2): Sprawdzam → Uruchamiam → Czekam na aplikację → [Loguję].
   * Wspólne dla logowania i strony 503. Licznik czasu od pokazania komponentu.
   */
  const props = defineProps<{
    phase: ServerStartPhase;
    /** Ostatni krok „Loguję” - tylko na stronie logowania. */
    withLogin?: boolean;
  }>();

  const STEPS: { key: string; label: string; phases: ServerStartPhase[] }[] = [
    { key: 'check', label: 'Sprawdzam serwer', phases: ['checking'] },
    { key: 'start', label: 'Uruchamiam serwer', phases: ['starting', 'waiting'] },
    { key: 'app', label: 'Czekam na aplikację', phases: ['waiting_app'] },
    { key: 'login', label: 'Loguję', phases: ['logging_in'] },
  ];
  const steps = computed(() => (props.withLogin ? STEPS : STEPS.slice(0, 3)));
  const currentIndex = computed(() => steps.value.findIndex(step => step.phases.includes(props.phase)));

  const seconds = ref(0);
  let timer: ReturnType<typeof setInterval> | null = null;
  onMounted(() => {
    timer = setInterval(() => seconds.value++, 1000);
  });
  onUnmounted(() => {
    if (timer) clearInterval(timer);
  });
  const elapsed = computed(() => `${Math.floor(seconds.value / 60)}:${String(seconds.value % 60).padStart(2, '0')}`);
</script>

<template>
  <section
    aria-label="Uruchamianie serwera"
    aria-live="polite"
    class="flex flex-col gap-3.5 rounded-xl border border-surface-200 bg-surface-0 p-4.5 dark:border-surface-700 dark:bg-surface-900"
  >
    <span class="flex flex-col gap-1">
      <b class="text-base text-surface-900 dark:text-surface-0">Serwer był uśpiony – uruchamiam go</b>
      <span class="text-sm text-surface-600 dark:text-surface-400">
        Zwykle 1–2 minuty.<template v-if="withLogin"> Zalogujesz się automatycznie.</template>
      </span>
    </span>
    <ol class="m-0 flex list-none flex-col gap-3 p-0">
      <li
        v-for="(step, index) in steps"
        :key="step.key"
        :aria-current="index === currentIndex ? 'step' : undefined"
        class="flex items-center gap-3 text-[15px]"
        :class="
          index === currentIndex
            ? 'font-semibold text-surface-900 dark:text-surface-0'
            : index < currentIndex
              ? 'text-surface-700 dark:text-surface-300'
              : 'text-surface-500 dark:text-surface-400'
        "
      >
        <span
          v-if="index < currentIndex"
          class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-green-600 text-white dark:bg-green-500"
        >
          <i class="pi pi-check text-xs" aria-hidden="true" />
        </span>
        <i v-else-if="index === currentIndex" class="pi pi-spinner pi-spin w-6 text-center text-xl text-primary" />
        <span
          v-else
          class="h-6 w-6 shrink-0 rounded-full border-2 border-surface-300 dark:border-surface-600"
          aria-hidden="true"
        />
        {{ step.label }}
        <span
          v-if="index === currentIndex"
          class="ml-auto text-sm font-normal tabular-nums text-surface-600 dark:text-surface-400"
        >
          {{ elapsed }}
        </span>
      </li>
    </ol>
  </section>
</template>
