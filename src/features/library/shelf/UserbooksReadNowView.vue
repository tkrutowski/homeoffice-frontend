<script setup lang="ts">
  import TheMenuLibrary from '@/features/library/_shared/TheMenuLibrary.vue';
  import MainPageShell from '@/components/layout/MainPageShell.vue';
  import UserBookSmall from '@/features/library/shelf/UserBookSmall.vue';
  import ReadNowActions from '@/features/library/shelf/ReadNowActions.vue';
  import { computed, ref } from 'vue';
  import type { UserBook } from '@/features/library/shelf/types';
  import { ReadingStatus } from '@/features/library/shelf/types';
  import { useUserbooksByStatusQuery } from '@/features/library/shelf/queries/useUserbooksQueries';

  const { data: userbooksData, isLoading: loadingUserbooks } = useUserbooksByStatusQuery(ReadingStatus.READ_NOW);
  const userbooks = computed<UserBook[]>(() => userbooksData.value ?? []);

  // Edycja, usuwanie i „Co dalej w cyklu?” (z propozycją po zmianie READ_NOW → READ) - wspólne z tablicą.
  const actions = ref<InstanceType<typeof ReadNowActions> | null>(null);
</script>

<template>
  <ReadNowActions ref="actions" />

  <MainPageShell>
    <template #top>
      <TheMenuLibrary />
    </template>

    <div>
      <div class="flex mt-5 dark:bg-surface-800 bg-surface-300 h-14 justify-center items-center gap-4">
        <p class="text-3xl font-semibold text-primary">Moja półka - aktualnie czytane...</p>
        <div v-if="loadingUserbooks">
          <ProgressSpinner style="width: 30px; height: 30px" stroke-width="5" />
        </div>
      </div>

      <div class="flex flex-row flex-wrap justify-center">
        <div v-for="ub in userbooks" :key="ub.id">
          <UserBookSmall
            :userbook="ub"
            show-next-in-series
            @edit="actions?.edit($event)"
            @delete="actions?.confirmDelete($event)"
            @next-in-series="actions?.askNextInSeries($event)"
          />
        </div>
      </div>
    </div>
  </MainPageShell>
</template>

<style scoped></style>
