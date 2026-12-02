<script setup lang="ts">
  import { onBeforeUnmount, onMounted, ref } from 'vue';
  import { CameraIcon, MicrophoneIcon } from '@heroicons/vue/24/outline';
  import { isSpeechRecognitionSupported } from '@/composables/useSpeechRecognition';

  /**
   * Pole „Zapytaj bibliotekę” w menu Library (od md, na każdej stronie modułu). Pisze się tu, Enter otwiera
   * okno z wynikami; mikrofon / aparat to skróty do okna. Klawisz `/` (poza polami tekstowymi) ustawia tu kursor.
   */
  const emit = defineEmits<{
    (e: 'submit', text: string): void;
    (e: 'voice'): void;
    (e: 'image', file: File): void;
  }>();

  const text = ref('');
  const inputRef = ref<HTMLInputElement | null>(null);
  const fileInputRef = ref<HTMLInputElement | null>(null);
  const speechSupported = isSpeechRecognitionSupported();

  function submit() {
    const value = text.value.trim();
    if (!value) return;
    emit('submit', value);
    text.value = '';
    inputRef.value?.blur();
  }

  function onImageSelected(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (file) emit('image', file);
  }

  function isTypingTarget(target: EventTarget | null): boolean {
    if (!(target instanceof HTMLElement)) return false;
    return target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName);
  }

  function onKeydown(event: KeyboardEvent) {
    if (event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey) return;
    if (isTypingTarget(event.target)) return;
    // Ukryte pole (telefon, otwarte okno modalne nad nim) - nie przejmujemy klawisza.
    if (!inputRef.value || inputRef.value.offsetParent === null || document.querySelector('.p-dialog-mask')) return;
    event.preventDefault();
    inputRef.value.focus();
  }

  onMounted(() => window.addEventListener('keydown', onKeydown));
  onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown));
</script>

<template>
  <div
    class="flex h-10 w-56 items-center gap-1.5 rounded-lg border border-surface-300 bg-surface-0 pl-3 pr-1 transition-colors focus-within:border-primary lg:w-80 xl:w-96 dark:border-surface-600 dark:bg-surface-950"
  >
    <i class="pi pi-sparkles text-sm text-primary" aria-hidden="true" />
    <label for="library-ask-menu-field" class="sr-only">Zapytaj bibliotekę</label>
    <input
      id="library-ask-menu-field"
      ref="inputRef"
      v-model="text"
      type="text"
      autocomplete="off"
      enterkeyhint="search"
      placeholder="Zapytaj bibliotekę…"
      maxlength="500"
      class="min-w-0 flex-1 border-0 bg-transparent text-sm text-surface-900 outline-none placeholder:text-surface-500 dark:text-surface-0"
      @keydown.enter.prevent="submit"
      @keydown.esc="inputRef?.blur()"
    />
    <kbd
      v-if="!text"
      class="hidden rounded border border-surface-300 px-1.5 text-xs text-surface-500 lg:inline dark:border-surface-600"
      aria-hidden="true"
      >/</kbd
    >
    <button
      v-if="text"
      type="button"
      class="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-primary hover:bg-surface-100 dark:hover:bg-surface-800"
      aria-label="Szukaj"
      @click="submit"
    >
      <i class="pi pi-send text-sm" aria-hidden="true" />
    </button>
    <template v-else>
      <button
        v-if="speechSupported"
        type="button"
        class="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-primary hover:bg-surface-100 dark:hover:bg-surface-800"
        aria-label="Zapytaj głosem"
        title="Zapytaj głosem"
        @click="emit('voice')"
      >
        <MicrophoneIcon class="h-4.5 w-4.5" aria-hidden="true" />
      </button>
      <button
        type="button"
        class="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-primary hover:bg-surface-100 dark:hover:bg-surface-800"
        aria-label="Szukaj po zdjęciu okładki"
        title="Szukaj po zdjęciu okładki"
        @click="fileInputRef?.click()"
      >
        <CameraIcon class="h-4.5 w-4.5" aria-hidden="true" />
      </button>
    </template>
    <input
      ref="fileInputRef"
      type="file"
      accept="image/*"
      class="hidden"
      tabindex="-1"
      aria-hidden="true"
      @change="onImageSelected"
    />
  </div>
</template>
