import { onBeforeUnmount, onMounted, ref } from 'vue';

export interface PageImageDropOptions {
  /** Np. tylko przy nowej książce (w edycji wiadomo już, o którą chodzi). */
  enabled: () => boolean;
  /** Plik obrazu: upuszczony albo wklejony (Ctrl+V) w dowolnym miejscu strony. */
  onImage: (file: File) => void;
  /** Upuszczony link (np. przeciągnięty z karty lubimyczytac.pl). */
  onLink: (url: string) => void;
  /** Przeciągnięto obrazek ze strony, ale przeglądarka dała tylko jego adres (nie pobieramy - CORS). */
  onImageAddressOnly: () => void;
}

function findImageFile(files: FileList | undefined | null): File | undefined {
  return Array.from(files ?? []).find(file => file.type.startsWith('image/'));
}

function carriesFileOrLink(event: DragEvent): boolean {
  const types = Array.from(event.dataTransfer?.types ?? []);
  return types.includes('Files') || types.includes('text/uri-list');
}

/**
 * Upuszczanie zdjęcia okładki / linku na całą stronę i wklejanie obrazu (Ctrl+V) poza polem wyszukiwania.
 * `active` = coś jest przeciągane nad stroną (do nakładki „Upuść…”). Wklejenie, które obsłużył już panel
 * wyszukiwania (`preventDefault`), jest pomijane; zwykły tekst wkleja się normalnie.
 */
export function usePageImageDrop(options: PageImageDropOptions) {
  const active = ref(false);
  let depth = 0;

  function reset() {
    depth = 0;
    active.value = false;
  }

  function onDragEnter(event: DragEvent) {
    if (!options.enabled() || !carriesFileOrLink(event)) return;
    event.preventDefault();
    depth++;
    active.value = true;
  }

  function onDragOver(event: DragEvent) {
    if (!active.value) return;
    event.preventDefault();
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy';
  }

  function onDragLeave() {
    if (!active.value) return;
    depth = Math.max(0, depth - 1);
    if (depth === 0) active.value = false;
  }

  function onDrop(event: DragEvent) {
    if (!active.value) return;
    reset();
    // Upuszczone na panel wyszukiwania, który sam to obsłużył.
    if (event.defaultPrevented) return;
    event.preventDefault();
    const file = findImageFile(event.dataTransfer?.files);
    if (file) {
      options.onImage(file);
      return;
    }
    if (/<img[\s>]/i.test(event.dataTransfer?.getData('text/html') ?? '')) {
      options.onImageAddressOnly();
      return;
    }
    const url = (event.dataTransfer?.getData('text/uri-list') ?? '')
      .split(/\r?\n/)
      .find(line => /^https?:\/\//i.test(line.trim()));
    if (url) options.onLink(url.trim());
  }

  function onPaste(event: ClipboardEvent) {
    if (!options.enabled() || event.defaultPrevented) return;
    const file = findImageFile(event.clipboardData?.files);
    if (!file) return;
    event.preventDefault();
    options.onImage(file);
  }

  onMounted(() => {
    window.addEventListener('dragenter', onDragEnter);
    window.addEventListener('dragover', onDragOver);
    window.addEventListener('dragleave', onDragLeave);
    window.addEventListener('drop', onDrop);
    window.addEventListener('paste', onPaste);
  });
  onBeforeUnmount(() => {
    window.removeEventListener('dragenter', onDragEnter);
    window.removeEventListener('dragover', onDragOver);
    window.removeEventListener('dragleave', onDragLeave);
    window.removeEventListener('drop', onDrop);
    window.removeEventListener('paste', onPaste);
  });

  return { active };
}
