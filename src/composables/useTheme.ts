import { readonly, ref } from 'vue';

/**
 * Wspólny stan motywu (klasa `dark` / `light` na `<html>` + `localStorage.theme`).
 * Stan na poziomie modułu - `ThemeSwitcher` w nagłówku i przełącznik w mobilnym arkuszu „Więcej” widzą to samo.
 */
const isDark = ref(false);

function applyClass(dark: boolean) {
  const root = document.documentElement;
  root.classList.toggle('dark', dark);
  root.classList.toggle('light', !dark);
  isDark.value = dark;
}

export function useTheme() {
  return {
    isDark: readonly(isDark),
    /** Odczyt zapisanego motywu przy starcie (bez zapisu do `localStorage`). */
    initTheme: () => applyClass(localStorage.getItem('theme') === 'dark'),
    setDark: (dark: boolean) => {
      applyClass(dark);
      localStorage.setItem('theme', dark ? 'dark' : 'light');
    },
  };
}
