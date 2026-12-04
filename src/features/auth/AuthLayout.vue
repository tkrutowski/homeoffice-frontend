<script setup lang="ts">
  import { useTheme } from '@/composables/useTheme';

  /**
   * Układ stron bez logowania (meta `authPage` - `App.vue` nie pokazuje wtedy `TheHeader`).
   * Od lg: panel HomeOffice po lewej (stałe ciemne tło jak `TheHeader`) + formularz po prawej;
   * telefon: pasek z logo i hasłem nad formularzem. Treść strony w slocie (szerokość do 400 px).
   */
  const { isDark, setDark } = useTheme();

  const modules = [
    { icon: 'pi-wallet', label: 'Finanse', description: 'kredyty, opłaty, zakupy na kartach' },
    { icon: 'pi-book', label: 'Biblioteka', description: 'katalog, półka, cykle, asystent AI' },
    { icon: 'pi-desktop', label: 'Urządzenia', description: 'sprzęt w domu i komputery' },
  ];
</script>

<template>
  <div class="flex min-h-0 w-full flex-1 flex-col overflow-y-auto lg:grid lg:grid-cols-[560px_minmax(0,1fr)]">
    <aside
      class="flex shrink-0 flex-col gap-4 bg-[#515455] px-5 pb-6 pt-4 text-surface-0 lg:gap-10 lg:px-14 lg:pb-10 lg:pt-14"
    >
      <div class="flex items-center justify-between">
        <span class="flex items-center gap-3">
          <img src="/homeoffice-mark.svg" alt="" class="h-9 w-9 lg:h-12 lg:w-12" />
          <span class="text-lg font-bold lg:text-2xl">HomeOffice</span>
        </span>
        <button
          type="button"
          class="flex h-11 w-11 items-center justify-center rounded-lg transition-colors hover:bg-white/10 lg:hidden"
          :aria-label="isDark ? 'Przełącz na jasny motyw' : 'Przełącz na ciemny motyw'"
          @click="setDark(!isDark)"
        >
          <i :class="`pi ${isDark ? 'pi-moon' : 'pi-sun'} text-xl`" aria-hidden="true" />
        </button>
      </div>

      <div class="flex flex-col gap-3 lg:mt-10">
        <p class="m-0 text-[22px] font-bold leading-tight lg:text-4xl">
          Domowe sprawy<br class="hidden lg:inline" />
          w jednym miejscu
        </p>
        <p class="m-0 hidden text-base leading-relaxed text-surface-200 lg:block">
          Płatności, biblioteka i sprzęt – z podsumowaniem na stronie głównej.
        </p>
      </div>

      <ul class="m-0 hidden list-none flex-col gap-4 p-0 lg:flex">
        <li v-for="module in modules" :key="module.label" class="flex items-center gap-3.5">
          <span class="flex h-10 w-10 items-center justify-center rounded-lg bg-white/10">
            <i :class="`pi ${module.icon} text-primary-300`" aria-hidden="true" />
          </span>
          <span class="flex flex-col">
            <b class="text-[15px]">{{ module.label }}</b>
            <span class="text-sm text-surface-200">{{ module.description }}</span>
          </span>
        </li>
      </ul>

      <nav aria-label="Informacje" class="mt-auto hidden gap-5 text-sm text-surface-200 lg:flex">
        <a href="/privacy" target="_blank" rel="noopener" class="hover:underline">Polityka prywatności</a>
        <a href="/terms" target="_blank" rel="noopener" class="hover:underline">Warunki korzystania</a>
      </nav>
    </aside>

    <main class="relative flex flex-1 flex-col items-center px-5 py-6 lg:justify-center lg:px-10 lg:py-12">
      <button
        type="button"
        class="absolute right-8 top-6 hidden h-11 w-11 items-center justify-center rounded-lg border border-surface-300 text-surface-700 transition-colors hover:bg-surface-100 dark:border-surface-600 dark:text-surface-200 dark:hover:bg-surface-800 lg:flex"
        :aria-label="isDark ? 'Przełącz na jasny motyw' : 'Przełącz na ciemny motyw'"
        @click="setDark(!isDark)"
      >
        <i :class="`pi ${isDark ? 'pi-moon' : 'pi-sun'} text-lg`" aria-hidden="true" />
      </button>

      <div class="w-full max-w-[400px]">
        <slot />
      </div>

      <nav
        aria-label="Informacje"
        class="mt-auto flex gap-4 pt-8 text-xs text-surface-600 dark:text-surface-400 lg:hidden"
      >
        <a href="/privacy" target="_blank" rel="noopener" class="hover:underline">Polityka prywatności</a>
        <a href="/terms" target="_blank" rel="noopener" class="hover:underline">Warunki korzystania</a>
      </nav>
    </main>
  </div>
</template>
