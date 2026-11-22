<script setup lang="ts">
  import { computed, ref } from 'vue';
  import { useIsFetching } from '@tanstack/vue-query';
  import { useAuthorizationStore } from '@/stores/authorization.ts';
  import router from '@/router';
  import { useRoute } from 'vue-router';
  import { libraryKeys } from '@/features/library/_shared/queryKeys';
  import OfficeIconButton from '@/components/OfficeIconButton.vue';
  import { useHoverMenubar } from '@/composables/useHoverMenubar';
  import LibraryAskDialog from '@/features/library/home/LibraryAskDialog.vue';

  const authorizationStore = useAuthorizationStore();
  const route = useRoute();
  const menubarRef = ref();
  const { onMenuMouseLeave } = useHoverMenubar(menubarRef);

  const activeMenu = computed(() => {
    console.log('activeMenu', route.path);
    if (route.path.includes('/homelib')) return 'dashboard';
    if (route.path.includes('/library/book/shell')) return 'shell';
    if (route.path.includes('/library/bookstores')) return 'bookstore';
    if (route.path.includes('/library/authors')) return 'author';
    if (route.path.includes('/library/book')) return 'book';
    if (route.path.includes('/library/series')) return 'book';
    return null; // Jeśli nie pasuje do żadnego menu
  });

  // Na tablicy jest już panel „Zapytaj bibliotekę” - przycisk w menu byłby duplikatem.
  const showAskButton = computed(() => authorizationStore.hasAccessLibrary && activeMenu.value !== 'dashboard');
  const showAskDialog = ref(false);

  const libraryFetchingCount = useIsFetching({ queryKey: libraryKeys.all });
  const allLoading = computed(() => libraryFetchingCount.value > 0);

  const items = ref([
    {
      label: 'Home',
      icon: 'pi pi-fw pi-home',
      command: () => {
        router.push({ name: 'Home' });
      },
    },
    {
      label: 'Tablica',
      icon: 'pi pi-fw pi-clipboard',
      class: `${activeMenu.value === 'dashboard' ? 'active' : ''}`,
      disabled: !authorizationStore.hasAccessLibrary,
      command: () => {
        router.push({ name: 'LibraryHome' });
      },
    },
    {
      label: 'Książki',
      icon: 'pi pi-book',
      class: `${activeMenu.value === 'book' ? 'active' : ''}`,
      disabled: !authorizationStore.hasAccessLibrary,
      items: [
        {
          label: 'Nowa książka',
          icon: 'pi pi-plus',
          command: () => {
            router.push({
              name: 'Book',
              params: { isEdit: 'false', bookId: 0 },
            });
          },
        },
        {
          label: 'Spis książek',
          icon: 'pi pi-fw pi-list',
          command: () => {
            if (window.location.href.includes(router.resolve({ name: 'Books' }).href)) {
              const redirect = JSON.stringify({ name: 'Books' });
              router.push({ path: '/refresh', query: { redirect: redirect } });
            } else {
              router.push({ name: 'Books' });
            }
          },
        },
        {
          label: 'Cykle',
          icon: 'pi pi-fw pi-list',
          command: () => {
            router.push({ name: 'SeriesSearch' });
          },
        },
        {
          label: 'Spis Cykli',
          icon: 'pi pi-fw pi-list',
          command: () => {
            router.push({ name: 'Series' });
          },
        },
      ],
    },
    {
      label: 'Księgarnie',
      icon: 'pi pi-fw pi-shop',
      class: `${activeMenu.value === 'bookstore' ? 'active' : ''}`,
      items: [
        {
          label: 'Lista księgarni',
          icon: 'pi pi-fw pi-list',
          command: () => {
            router.push({ name: 'Bookstores' });
          },
        },
      ],
    },
    {
      label: 'Autorzy',
      icon: 'pi pi-fw pi-users',
      class: `${activeMenu.value === 'author' ? 'active' : ''}`,
      items: [
        {
          label: 'Lista autorów',
          icon: 'pi pi-fw pi-list',
          command: () => {
            router.push({ name: 'Authors' });
          },
        },
      ],
    },
    {
      label: 'Moja półka',
      icon: 'pi pi-fw pi-address-book',
      class: `${activeMenu.value === 'shell' ? 'active' : ''}`,
      disabled: !authorizationStore.hasAccessLibrary,
      items: [
        {
          label: 'Aktualnie czytane',
          icon: 'pi pi-list',
          command: () => {
            router.push({
              name: 'UserBooksReadNow',
            });
          },
        },
        {
          label: 'Poczekalnia',
          icon: 'pi pi-fw pi-list',
          to: { name: 'Invoices' },
          command: () => {
            router.push({ name: 'UserBooksToRead' });
          },
        },
        {
          label: 'Przeczytane',
          icon: 'pi pi-fw pi-list',
          command: () => {
            router.push({ name: 'UserBooksRead' });
          },
        },
      ],
    },
    {
      label: 'Statystyki',
      icon: 'pi pi-fw pi-chart-line',
      disabled: !authorizationStore.hasAccessLibrary,
      command: () => {
        router.push({ name: 'Statistics' });
      },
    },
  ]);
</script>

<template>
  <Menubar ref="menubarRef" :model="items" @mouseleave="onMenuMouseLeave">
    <template #end>
      <div class="flex flex-row items-center gap-4">
        <Button
          v-if="showAskButton"
          label="Zapytaj AI"
          icon="pi pi-sparkles"
          size="small"
          outlined
          title="Zapytaj asystenta AI o książkę albo tomy cyklu"
          @click="showAskDialog = true"
        />
        <OfficeIconButton
          class="cursor-default text-green-500"
          icon="pi pi-check-square"
          :loading="allLoading"
          title="Określa, czy wyświetlane dane są aktualne."
        />
        <div v-if="!authorizationStore.isAuthenticatedOrToken">
          <router-link :to="{ name: 'login' }" style="text-decoration: none">
            <Button class="font-bold uppercase tracking-wider" outlined>zaloguj</Button>
          </router-link>
        </div>
        <div v-else>
          <Button
            class="font-bold uppercase tracking-wider"
            icon="pi pi-power-off"
            outlined
            label="WYLOGUJ"
            icon-pos="right"
            :onclick="authorizationStore.logout"
          />
        </div>
      </div>
    </template>
  </Menubar>
  <LibraryAskDialog v-if="showAskButton" v-model:visible="showAskDialog" />
</template>
