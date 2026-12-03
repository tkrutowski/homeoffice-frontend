<script setup lang="ts">
  import { computed, ref, watch } from 'vue';
  import type { Series } from '@/features/library/series/types';
  import { useSeriesNewVolumesQuery, useSeriesQuery } from '@/features/library/series/queries/useSeriesQueries';
  import { cloneSeries } from '@/features/library/_shared/cloneEntities';
  import { describeSeriesSource, joinSeriesUrls, seriesLinks } from '@/features/library/series/seriesVolumes';
  import { ptFieldInputText, ptTextareaField } from '@/config/formFieldPt';
  import SeriesSourceField from '@/features/library/series/SeriesSourceField.vue';
  import { UtilsService } from '@/service/UtilsService';

  /**
   * Okno „Nowy cykl” / „Edytuj cykl” (strona Cykli, „＋ Dodaj cykl” w formularzu książki).
   * Komputer: 640 px; telefon: pełny ekran ze strzałką ←. Źródła to lista adresów z rozpoznaniem serwisu
   * (`describeSeriesSource`) - zapis jako `Series.url` rozdzielone `;;`.
   */
  const visible = defineModel<boolean>('visible', { default: false });
  const props = withDefaults(
    defineProps<{
      idSeries?: number;
      isEdit?: boolean;
      /** Nowy cykl: wstępnie wypełniona nazwa / adres (np. z podpowiedzi albo importu książki). */
      defaultTitle?: string;
      defaultUrl?: string;
      /** „Po zapisie sprawdź tomy w źródłach” przy nowym cyklu (na stronie Cykli). */
      offerCheck?: boolean;
      /** „Usuń cykl” w edycji - potwierdzenie robi rodzic. */
      deletable?: boolean;
    }>(),
    { idSeries: 0, isEdit: false, defaultTitle: '', defaultUrl: '', offerCheck: false, deletable: false }
  );
  const emit = defineEmits<{
    /** `checkAfterSave` - nowy cykl ma od razu sprawdzić tomy w źródłach. */
    (e: 'save', series: Series, checkAfterSave: boolean): void;
    (e: 'cancel'): void;
    (e: 'delete', series: Series): void;
  }>();

  const editing = computed(() => props.isEdit && props.idSeries > 0);
  const { data: seriesDetail, isLoading } = useSeriesQuery(
    () => props.idSeries,
    () => visible.value && editing.value
  );
  const { data: newVolumesData } = useSeriesNewVolumesQuery(() =>
    visible.value && editing.value ? props.idSeries : 0
  );

  const emptySeries = (): Series => ({
    id: 0,
    title: '',
    description: '',
    url: '',
    checkDate: null,
    hasNewBooks: false,
  });
  const series = ref<Series>(emptySeries());
  const urls = ref<string[]>(['']);
  const checkAfterSave = ref(true);
  const submitted = ref(false);

  function fill(source: Series | null) {
    series.value = source ? cloneSeries(source) : { ...emptySeries(), title: props.defaultTitle.trim() };
    const links = source ? seriesLinks(source).map(link => link.url) : [props.defaultUrl.trim()].filter(Boolean);
    urls.value = links.length ? links : [''];
    submitted.value = false;
    checkAfterSave.value = true;
  }

  watch(visible, open => {
    if (open) fill(editing.value ? (seriesDetail.value ?? null) : null);
  });
  watch(seriesDetail, detail => {
    if (visible.value && editing.value && detail) fill(detail);
  });

  const sources = computed(() => urls.value.map(url => ({ url, info: describeSeriesSource(url) })));
  const hasSupportedSource = computed(() => sources.value.some(source => source.info.supported));
  const titleError = computed(() => submitted.value && !series.value.title.trim());
  const hasUrlError = computed(() => sources.value.some(source => !!source.url.trim() && !source.info.valid));

  function addUrl() {
    urls.value = [...urls.value, ''];
  }
  function removeUrl(index: number) {
    urls.value = urls.value.filter((_, i) => i !== index);
    if (!urls.value.length) urls.value = [''];
  }

  const statusLabel = computed(() => {
    if (!editing.value || !seriesDetail.value) return null;
    const count = newVolumesData.value?.length ?? 0;
    const checked = seriesDetail.value.checkDate
      ? `sprawdzono ${new Date(seriesDetail.value.checkDate).toLocaleDateString('pl-PL')}`
      : 'jeszcze nie sprawdzano tomów';
    const fresh = count
      ? `${count} ${UtilsService.pluralPl(count, 'nowy tom', 'nowe tomy', 'nowych tomów')} spoza biblioteki`
      : 'brak nowych tomów';
    return `${fresh} · ${checked}`;
  });

  function submit() {
    submitted.value = true;
    if (titleError.value || hasUrlError.value) return;
    const result: Series = {
      ...series.value,
      title: series.value.title.trim(),
      description: series.value.description?.trim() ?? '',
      url: joinSeriesUrls(urls.value),
    };
    emit('save', result, !editing.value && props.offerCheck && checkAfterSave.value && hasSupportedSource.value);
  }

  function cancel() {
    visible.value = false;
    emit('cancel');
  }

  const labelClass = 'text-sm font-semibold text-surface-800 dark:text-surface-100';
</script>

<template>
  <Dialog
    v-model:visible="visible"
    modal
    close-on-escape
    :draggable="false"
    class="md:w-160"
    :pt="{
      root: {
        class:
          'max-md:m-0! max-md:h-dvh! max-md:max-h-none! max-md:w-screen! max-md:max-w-none! max-md:rounded-none! max-md:border-0!',
      },
      header: { class: 'border-b border-surface-200 max-md:px-2! max-md:py-2! dark:border-surface-700' },
      content: { class: 'pt-5!' },
      footer: { class: 'border-t border-surface-200 pt-3! dark:border-surface-700' },
      pcCloseButton: { root: { class: 'max-md:hidden!' } },
    }"
  >
    <template #header>
      <div class="flex items-center gap-1">
        <Button
          icon="pi pi-arrow-left"
          text
          rounded
          severity="secondary"
          class="h-11 w-11 md:hidden"
          aria-label="Wstecz"
          @click="cancel"
        />
        <h2 class="text-lg font-bold text-surface-900 md:text-xl dark:text-surface-0">
          {{ editing ? 'Edytuj cykl' : 'Nowy cykl' }}
        </h2>
      </div>
    </template>

    <p v-if="editing && isLoading" class="text-surface-600 dark:text-surface-400">Wczytywanie…</p>
    <form v-else id="series-form" class="flex flex-col gap-5" novalidate @submit.prevent="submit">
      <div class="flex flex-col gap-1.5">
        <label :class="labelClass" for="series-title">Nazwa <span class="text-primary">*</span></label>
        <InputText
          id="series-title"
          v-model="series.title"
          :pt="ptFieldInputText"
          :invalid="titleError"
          :class="{ 'border-red-500! dark:border-red-400!': titleError }"
        />
        <small v-if="titleError" class="text-sm text-red-600 dark:text-red-400">Podaj nazwę cyklu.</small>
      </div>

      <fieldset class="flex min-w-0 flex-col gap-2.5">
        <legend :class="labelClass" class="mb-1">Źródła cyklu</legend>
        <p class="text-sm text-surface-600 dark:text-surface-400">
          Wklej adres strony cyklu. Z lubimyczytac.pl, legimi.pl i upolujebooka.pl sprawdzimy nowe tomy; lubimyczytac.pl
          obsługuje też asystenta AI.
        </p>
        <SeriesSourceField
          v-for="(_, position) in urls"
          :key="position"
          v-model="urls[position]"
          :position="position"
          :show-error="submitted"
          @remove="removeUrl(position)"
        />
        <Button label="Dodaj adres" icon="pi pi-plus" text size="small" class="self-start" @click="addUrl" />
      </fieldset>

      <div class="flex flex-col gap-1.5">
        <label :class="labelClass" for="series-description">Opis</label>
        <Textarea
          id="series-description"
          v-model="series.description"
          rows="3"
          auto-resize
          placeholder="Opcjonalnie"
          fluid
          :pt="ptTextareaField"
        />
      </div>

      <p
        v-if="statusLabel"
        class="flex items-center gap-2 rounded-lg bg-surface-100 px-3 py-2.5 text-sm text-surface-700 dark:bg-surface-800 dark:text-surface-200"
      >
        <i
          class="pi pi-circle-fill text-[8px]"
          :class="(newVolumesData?.length ?? 0) > 0 ? 'text-green-500' : 'text-surface-400'"
          aria-hidden="true"
        />
        {{ statusLabel }}
      </p>

      <label
        v-if="!editing && offerCheck && hasSupportedSource"
        class="flex cursor-pointer items-center gap-2.5 text-sm text-surface-800 dark:text-surface-100"
      >
        <Checkbox v-model="checkAfterSave" binary input-id="series-check-after-save" />
        Po zapisie sprawdź tomy w źródłach
      </label>
    </form>

    <template #footer>
      <div class="flex w-full items-center gap-2">
        <Button
          v-if="editing && deletable && seriesDetail"
          label="Usuń cykl"
          icon="pi pi-trash"
          text
          severity="danger"
          class="max-md:px-2"
          @click="emit('delete', seriesDetail)"
        />
        <span class="flex-1" />
        <Button label="Anuluj" text severity="secondary" class="max-md:hidden" @click="cancel" />
        <Button
          type="submit"
          form="series-form"
          :label="editing ? 'Zapisz' : 'Zapisz cykl'"
          icon="pi pi-check"
          class="max-md:h-12 max-md:flex-1"
        />
      </div>
    </template>
  </Dialog>
</template>
