<template>
  <button
    type="button"
    class="flex h-11 w-11 items-center justify-center rounded-lg text-surface-0 transition-colors hover:bg-white/10"
    :aria-label="iconClass === 'pi-moon' ? 'Przełącz na jasny motyw' : 'Przełącz na ciemny motyw'"
    @click="onThemeToggle"
  >
    <i :class="`pi ${iconClass} text-2xl`" aria-hidden="true"></i>
  </button>
</template>

<script setup lang="ts">
  import { computed, onMounted } from 'vue';
  import { useTheme } from '@/composables/useTheme';

  const { isDark, initTheme, setDark } = useTheme();
  const iconClass = computed(() => (isDark.value ? 'pi-moon' : 'pi-sun'));

  const onThemeToggle = () => setDark(!isDark.value);

  onMounted(initTheme);
</script>
