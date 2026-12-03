<script setup lang="ts">
  import { computed, ref } from 'vue';
  import type { MenuItem } from 'primevue/menuitem';
  import { useToast } from 'primevue/usetoast';
  import { useCheckSeriesNewVolumesMutation } from '@/features/library/series/queries/useSeriesMutations';
  import type { Series } from '@/features/library/series/types';
  import SeriesAssistant from '@/features/library/series/SeriesAssistant.vue';
  import SeriesVolumes from '@/features/library/series/SeriesVolumes.vue';
  import { seriesLinks } from '@/features/library/series/seriesVolumes';
  import { UtilsService } from '@/service/UtilsService';

  /**
   * Wybrany cykl: nagłówek (źródła, „Sprawdź nowe tomy”, „⋮” edycja / usunięcie), asystent AI i tomy.
   * Telefon: przyklejony nagłówek „←” (strona `/library/series/:id` bez dolnej nawigacji).
   */
  const props = defineProps<{
    series: Series;
  }>();
  const emit = defineEmits<{
    (e: 'back'): void;
    (e: 'edit', series: Series): void;
    (e: 'delete', series: Series): void;
  }>();

  const links = computed(() => seriesLinks(props.series));
  const checkableLinks = computed(() => links.value.filter(link => link.checkable));

  const toast = useToast();
  const { mutate: checkSeries, isPending: checking } = useCheckSeriesNewVolumesMutation();

  /** `url` = jedno źródło; brak = wszystkie obsługiwane źródła cyklu (wyniki się sumują). */
  function runCheck(url?: string) {
    checkSeries(
      { seriesId: props.series.id, url },
      {
        onSuccess: volumes =>
          toast.add({
            severity: volumes.length ? 'success' : 'info',
            summary: 'Sprawdzono cykl',
            detail: volumes.length
              ? `Tomy spoza biblioteki: ${volumes.length}.`
              : 'Wszystkie tomy ze źródła są już w katalogu.',
            life: 4000,
          }),
        onError: error =>
          toast.add({
            severity: 'error',
            summary: 'Błąd',
            detail: UtilsService.getApiErrorMessage(error, 'Nie udało się sprawdzić nowych tomów.'),
            life: 5000,
          }),
      }
    );
  }

  const sourceMenu = ref();
  const sourceMenuItems = computed<MenuItem[]>(() => [
    { label: 'Wszystkie źródła', icon: 'pi pi-refresh', command: () => runCheck() },
    { separator: true },
    ...checkableLinks.value.map(link => ({
      label: link.host,
      icon: 'pi pi-search',
      command: () => runCheck(link.url),
    })),
  ]);
  function checkNew(event: Event) {
    if (checkableLinks.value.length === 1) runCheck();
    else sourceMenu.value?.toggle(event);
  }
  const checkTitle = computed(() =>
    checkableLinks.value.length
      ? 'Sprawdź w źródle cyklu, czy wyszły nowe tomy'
      : 'Dodaj adres cyklu z lubimyczytac.pl, legimi.pl albo upolujebooka.pl w edycji cyklu'
  );

  const moreMenu = ref();
  const moreMenuItems = computed<MenuItem[]>(() => [
    { label: 'Edytuj cykl', icon: 'pi pi-pencil', command: () => emit('edit', props.series) },
    { separator: true },
    { label: 'Usuń cykl', icon: 'pi pi-trash', command: () => emit('delete', props.series) },
  ]);

  const checkedLabel = computed(() => {
    if (!props.series.checkDate) return 'jeszcze nie sprawdzano nowych tomów';
    return `sprawdzono ${new Date(props.series.checkDate).toLocaleDateString('pl-PL')}`;
  });
  const bookCountLabel = computed(() => {
    const count = props.series.bookCount;
    if (count == null) return null;
    return `${count} ${UtilsService.pluralPl(count, 'tom', 'tomy', 'tomów')} w katalogu`;
  });
</script>

<template>
  <Menu ref="sourceMenu" :model="sourceMenuItems" popup />
  <Menu ref="moreMenu" :model="moreMenuItems" popup />

  <!-- TELEFON: nagłówek strony cyklu -->
  <header
    class="sticky top-0 z-10 flex h-14 items-center gap-0.5 border-b border-surface-200 bg-surface-0 pl-2 pr-1 md:hidden dark:border-surface-800 dark:bg-surface-900"
  >
    <Button
      icon="pi pi-arrow-left"
      text
      rounded
      severity="secondary"
      class="h-11 w-11"
      aria-label="Wstecz"
      @click="emit('back')"
    />
    <h1 class="min-w-0 flex-1 truncate text-[17px] font-semibold text-surface-900 dark:text-surface-0">
      {{ series.title }}
    </h1>
    <Button
      icon="pi pi-refresh"
      text
      rounded
      severity="secondary"
      class="h-11 w-11"
      :loading="checking"
      :disabled="!checkableLinks.length"
      aria-label="Sprawdź nowe tomy"
      @click="checkNew"
    />
    <Button
      icon="pi pi-ellipsis-v"
      text
      rounded
      severity="secondary"
      class="h-11 w-11"
      aria-label="Więcej akcji"
      aria-haspopup="true"
      @click="moreMenu?.toggle($event)"
    />
  </header>

  <div class="flex flex-col gap-5 px-4 py-4 md:px-9 md:py-7">
    <!-- KOMPUTER: nagłówek -->
    <div class="hidden items-start gap-3 md:flex">
      <div class="flex min-w-0 flex-1 flex-col gap-2">
        <h2 class="text-3xl font-bold text-surface-900 dark:text-surface-0">{{ series.title }}</h2>
        <div class="flex flex-wrap items-center gap-2 text-sm text-surface-600 dark:text-surface-400">
          <a
            v-for="link in links"
            :key="link.url"
            :href="link.url"
            target="_blank"
            rel="noopener noreferrer"
            class="inline-flex h-7 items-center gap-1.5 rounded-full bg-surface-100 px-3 text-surface-800 hover:bg-surface-200 dark:bg-surface-800 dark:text-surface-100 dark:hover:bg-surface-700"
          >
            {{ link.host }} <i class="pi pi-external-link text-[10px]" aria-hidden="true" />
          </a>
          <span v-if="bookCountLabel">{{ bookCountLabel }}</span>
          <span>· {{ checkedLabel }}</span>
        </div>
      </div>
      <Button
        label="Sprawdź nowe tomy"
        icon="pi pi-refresh"
        outlined
        severity="secondary"
        :loading="checking"
        :disabled="!checkableLinks.length"
        :title="checkTitle"
        @click="checkNew"
      />
      <Button
        icon="pi pi-ellipsis-v"
        outlined
        severity="secondary"
        aria-label="Więcej akcji"
        aria-haspopup="true"
        @click="moreMenu?.toggle($event)"
      />
    </div>

    <!-- TELEFON: źródła i data sprawdzenia -->
    <div class="flex flex-wrap items-center gap-2 text-xs text-surface-600 md:hidden dark:text-surface-400">
      <a
        v-for="link in links"
        :key="link.url"
        :href="link.url"
        target="_blank"
        rel="noopener noreferrer"
        class="inline-flex h-7 items-center gap-1 rounded-full bg-surface-100 px-2.5 text-surface-800 dark:bg-surface-800 dark:text-surface-100"
      >
        {{ link.host }} <i class="pi pi-external-link text-[9px]" aria-hidden="true" />
      </a>
      <span>{{ checkedLabel }}</span>
    </div>

    <p v-if="series.description" class="text-sm leading-relaxed text-surface-600 dark:text-surface-400">
      {{ series.description }}
    </p>

    <SeriesAssistant :series="series" />
    <SeriesVolumes :series="series" />
  </div>
</template>
