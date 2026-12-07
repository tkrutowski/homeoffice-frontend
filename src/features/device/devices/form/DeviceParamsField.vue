<script setup lang="ts">
  import { computed, ref } from 'vue';
  import {
    duplicateParamKeys,
    paramRow,
    parseParamList,
    type ParamRow,
  } from '@/features/device/devices/form/deviceParams';

  /** Parametry edytowane w miejscu; kolejność przeciąganiem za uchwyt, „Wklej listę” dodaje wiele naraz. */
  const rows = defineModel<ParamRow[]>({ required: true });

  const duplicates = computed(() => duplicateParamKeys(rows.value));

  const add = () => (rows.value = [...rows.value, paramRow()]);
  const remove = (row: ParamRow) => (rows.value = rows.value.filter(r => r !== row));

  const dragged = ref<number | null>(null);
  const armed = ref<number | null>(null);
  function dragOver(index: number) {
    if (dragged.value === null || dragged.value === index) return;
    const next = [...rows.value];
    const [moved] = next.splice(dragged.value, 1);
    next.splice(index, 0, moved);
    rows.value = next;
    dragged.value = index;
  }
  function move(index: number, step: number) {
    const target = index + step;
    if (target < 0 || target >= rows.value.length) return;
    const next = [...rows.value];
    [next[index], next[target]] = [next[target], next[index]];
    rows.value = next;
  }
  function dragEnd() {
    dragged.value = null;
    armed.value = null;
  }

  const showPaste = ref(false);
  const pasted = ref('');
  const parsed = computed(() => parseParamList(pasted.value));
  function applyPaste() {
    // Ta sama nazwa - nowa wartość zastępuje starą, reszta dopisuje się na końcu.
    const next = [...rows.value];
    for (const row of parsed.value) {
      const index = next.findIndex(r => r.key.trim() === row.key);
      if (index >= 0) next[index] = { ...next[index], value: row.value };
      else next.push(row);
    }
    rows.value = next.filter(r => r.key.trim() || r.value.trim());
    pasted.value = '';
    showPaste.value = false;
  }
</script>

<template>
  <div class="flex flex-col gap-2">
    <div
      v-for="(row, index) in rows"
      :key="row.id"
      class="flex items-start gap-1.5"
      :draggable="armed === row.id"
      :class="{ 'opacity-50': dragged === index }"
      @dragstart="dragged = index"
      @dragover.prevent="dragOver(index)"
      @dragend="dragEnd"
    >
      <button
        type="button"
        class="hidden h-9 cursor-grab items-center px-1 text-surface-400 md:flex"
        aria-label="Przesuń (strzałki góra / dół)"
        @mousedown="armed = row.id"
        @mouseup="armed = null"
        @keydown.up.prevent="move(index, -1)"
        @keydown.down.prevent="move(index, 1)"
      >
        <i class="pi pi-bars" aria-hidden="true" />
      </button>
      <div class="flex min-w-0 flex-1 flex-col gap-1.5 md:flex-row md:items-start">
        <InputText
          v-model="row.key"
          placeholder="Nazwa"
          aria-label="Nazwa parametru"
          :invalid="duplicates.includes(row.key.trim())"
          class="md:w-2/5"
        />
        <Textarea
          v-model="row.value"
          rows="1"
          auto-resize
          placeholder="Wartość"
          aria-label="Wartość parametru"
          class="min-w-0 md:flex-1"
        />
      </div>
      <Button icon="pi pi-times" text rounded severity="secondary" aria-label="Usuń parametr" @click="remove(row)" />
    </div>

    <small v-if="duplicates.length" class="text-red-600 dark:text-red-400">
      Powtórzone nazwy: {{ duplicates.join(', ') }}
    </small>

    <div class="flex flex-wrap gap-2">
      <Button label="Dodaj parametr" icon="pi pi-plus" text size="small" @click="add" />
      <Button
        label="Wklej listę"
        icon="pi pi-clipboard"
        text
        size="small"
        :aria-expanded="showPaste"
        @click="showPaste = !showPaste"
      />
    </div>

    <div v-if="showPaste" class="flex flex-col gap-2">
      <Textarea v-model="pasted" rows="6" fluid placeholder='Przekątna: 27"' aria-label="Lista parametrów" />
      <div class="flex items-center justify-end gap-2">
        <span class="flex-1 text-xs text-surface-600 dark:text-surface-400">
          Linie „klucz: wartość” · rozpoznano {{ parsed.length }}
        </span>
        <Button label="Dodaj" size="small" :disabled="parsed.length === 0" @click="applyPaste" />
      </div>
    </div>
  </div>
</template>
