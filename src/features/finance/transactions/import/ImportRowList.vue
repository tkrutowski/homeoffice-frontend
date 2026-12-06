<script setup lang="ts">
  /**
   * Lista wierszy importu („Gotowe do zapisu”, „Zapisane i w bazie”): data, firma + opis, kategoria / karta, kwota.
   * Z `selectable` - pole wyboru i „Wszystkie”; z `expandable` - kliknięcie rozwija wiersz (slot `editor`,
   * na komputerze w miejscu; na telefonie rodzic pokazuje arkusz - `inline = false`).
   */
  import { computed } from 'vue';
  import { formatSignedMoney, shortImportDate } from '@/features/finance/transactions/import/importRows';

  export interface ImportListItem {
    key: string;
    date: string;
    firm: string;
    description: string;
    /** Kategoria albo karta. */
    tagLabel: string;
    tagColor?: string | null;
    tagMissing?: boolean;
    amount: number;
    selected?: boolean;
    status?: 'saved' | 'exists' | null;
  }

  const props = defineProps<{
    title: string;
    hint?: string;
    items: ImportListItem[];
    selectable?: boolean;
    expandable?: boolean;
    expandedKey?: string | null;
    inline?: boolean;
    compact?: boolean;
  }>();
  const emit = defineEmits<{
    toggle: [key: string];
    toggleAll: [value: boolean];
    expand: [key: string | null];
  }>();

  const allSelected = computed(() => props.items.length > 0 && props.items.every(i => i.selected));

  function onRowClick(key: string) {
    if (!props.expandable) return;
    emit('expand', props.expandedKey === key ? null : key);
  }
</script>

<template>
  <section
    class="overflow-hidden rounded-2xl border border-surface-200 bg-surface-0 dark:border-surface-700 dark:bg-surface-900"
  >
    <div class="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3">
      <h2 class="m-0 text-base font-bold text-surface-900 dark:text-surface-0">{{ title }} · {{ items.length }}</h2>
      <span v-if="hint && !compact" class="text-sm text-surface-600 dark:text-surface-400">{{ hint }}</span>
      <span class="flex-1" />
      <slot name="actions" />
      <label
        v-if="selectable && items.length > 0"
        class="flex cursor-pointer items-center gap-2 text-sm text-surface-700 dark:text-surface-300"
      >
        <Checkbox :model-value="allSelected" binary @update:model-value="emit('toggleAll', !!$event)" />
        Wszystkie
      </label>
    </div>

    <ul class="m-0 list-none p-0">
      <li
        v-for="item in items"
        :key="item.key"
        class="border-t border-surface-100 dark:border-surface-800"
        :class="
          expandedKey === item.key && inline
            ? 'bg-primary-50/60 shadow-[inset_3px_0_var(--p-primary-color)] dark:bg-primary-950/20'
            : ''
        "
      >
        <div
          class="grid items-center gap-3 px-4 py-2.5"
          :class="[
            compact
              ? selectable
                ? 'grid-cols-[1.5rem_minmax(0,1fr)_auto]'
                : 'grid-cols-[minmax(0,1fr)_auto]'
              : selectable
                ? 'grid-cols-[1.5rem_3rem_minmax(0,1fr)_11rem_7rem_1.25rem]'
                : 'grid-cols-[3rem_minmax(0,1fr)_11rem_7rem_5.5rem]',
            expandable ? 'cursor-pointer hover:bg-surface-50 dark:hover:bg-surface-800/50' : '',
          ]"
          @click="onRowClick(item.key)"
        >
          <span v-if="selectable" class="flex" @click.stop>
            <Checkbox
              :model-value="!!item.selected"
              binary
              :aria-label="`Zapisz: ${item.firm}`"
              @update:model-value="emit('toggle', item.key)"
            />
          </span>
          <span v-if="!compact" class="text-sm font-semibold tabular-nums text-surface-700 dark:text-surface-300">
            {{ shortImportDate(item.date) }}
          </span>

          <span class="flex min-w-0 flex-col" :class="compact ? 'gap-0.5' : ''">
            <span class="truncate text-sm">
              <b class="text-surface-900 dark:text-surface-0">{{ item.firm || 'Bez firmy' }}</b>
              <span v-if="!compact" class="text-surface-600 dark:text-surface-400"> · {{ item.description }}</span>
            </span>
            <span
              v-if="compact"
              class="inline-flex min-w-0 items-center gap-1.5 text-xs"
              :class="
                item.tagMissing
                  ? 'font-semibold text-red-700 dark:text-red-400'
                  : 'text-surface-700 dark:text-surface-300'
              "
            >
              <span
                aria-hidden="true"
                class="h-2 w-2 shrink-0 rounded-full"
                :class="item.tagMissing ? 'bg-red-600' : ''"
                :style="item.tagColor ? { backgroundColor: item.tagColor } : undefined"
              />
              <span class="truncate">{{ item.tagLabel }}</span>
            </span>
          </span>

          <span
            v-if="!compact"
            class="inline-flex min-w-0 items-center gap-1.5 text-sm"
            :class="
              item.tagMissing
                ? 'font-semibold text-red-700 dark:text-red-400'
                : 'text-surface-700 dark:text-surface-300'
            "
          >
            <span
              aria-hidden="true"
              class="h-2.5 w-2.5 shrink-0 rounded-full"
              :class="item.tagMissing ? 'bg-red-600' : ''"
              :style="item.tagColor ? { backgroundColor: item.tagColor } : undefined"
            />
            <span class="truncate">{{ item.tagLabel }}</span>
          </span>

          <span class="flex flex-col items-end">
            <span
              class="whitespace-nowrap text-right text-sm font-bold tabular-nums"
              :class="
                item.amount > 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-surface-900 dark:text-surface-0'
              "
            >
              {{ formatSignedMoney(item.amount) }}
            </span>
            <span v-if="compact" class="text-xs font-semibold tabular-nums text-surface-600 dark:text-surface-400">
              {{ shortImportDate(item.date) }}
            </span>
          </span>

          <i
            v-if="!compact && expandable"
            :class="expandedKey === item.key ? 'pi pi-chevron-up' : 'pi pi-chevron-down'"
            class="text-xs text-surface-600 dark:text-surface-400"
            aria-hidden="true"
          />
          <span v-else-if="!compact && item.status" class="text-right">
            <Tag
              :value="item.status === 'saved' ? 'zapisane' : 'w bazie'"
              :severity="item.status === 'saved' ? 'success' : 'secondary'"
              class="text-xs"
            />
          </span>
        </div>

        <div v-if="inline && expandable && expandedKey === item.key" class="px-4 pb-4 md:pl-24" @click.stop>
          <div
            class="rounded-xl border border-surface-200 bg-surface-0 p-4 dark:border-surface-700 dark:bg-surface-900"
          >
            <slot name="editor" :item="item" />
          </div>
        </div>
      </li>
    </ul>
    <p
      v-if="items.length === 0"
      class="m-0 border-t border-surface-100 px-4 py-4 text-sm text-surface-600 dark:border-surface-800 dark:text-surface-400"
    >
      Brak wierszy.
    </p>
  </section>
</template>
