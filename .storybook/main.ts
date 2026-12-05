import { fileURLToPath, URL } from 'node:url';
import { PrimeVueResolver } from '@primevue/auto-import-resolver';
import type { StorybookConfig } from '@storybook/vue3-vite';
import { mergeConfig } from 'vite';
import Components from 'unplugin-vue-components/vite';

const config: StorybookConfig = {
  stories: ['../src/**/*.stories.ts'],
  addons: [],
  framework: '@storybook/vue3-vite',
  async viteFinal(baseConfig) {
    // PWA (service worker) nie ma sensu w Storybooku, a przy `build-storybook` wywraca build: próbuje dodać
    // do precache pliki Storybooka większe niż limit 2 MiB (sb-manager/globals-runtime.js).
    baseConfig.plugins = (baseConfig.plugins ?? [])
      .flat()
      .filter(plugin => !(plugin && 'name' in plugin && String(plugin.name).startsWith('vite-plugin-pwa')));
    return mergeConfig(baseConfig, {
      plugins: [
        Components({
          resolvers: [PrimeVueResolver()],
        }),
      ],
      resolve: {
        alias: {
          '@': fileURLToPath(new URL('../src', import.meta.url)),
        },
      },
    });
  },
};

export default config;