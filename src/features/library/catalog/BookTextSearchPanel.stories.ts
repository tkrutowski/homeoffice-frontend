import { ref } from 'vue';
import BookTextSearchPanel from '@/features/library/catalog/BookTextSearchPanel.vue';
import {
  mockSearchCandidates,
  mockTextSearchFindBook,
  mockTextSearchFindBookAmbiguous,
  mockTextSearchFindBookEmpty,
  mockTextSearchSeriesAll,
  mockTextSearchSeriesAmbiguous,
  mockTextSearchSeriesNext,
  mockTextSearchTitleNotRecognized,
} from '@/features/library/_shared/storybook/fixtures';
import { buildSeriesExamples } from '@/features/library/catalog/bookSearchMessages';
import sampleCover from '@/features/library/_shared/storybook/sample-cover.jpg';
import type { Meta, StoryObj } from '@storybook/vue3-vite';

const meta = {
  title: 'Library/Catalog/BookTextSearchPanel',
  component: BookTextSearchPanel,
  args: {
    text: '',
    response: null,
    loading: false,
    importLoading: false,
    importingUrl: null,
  },
  render: args => ({
    components: { BookTextSearchPanel },
    setup() {
      const text = ref(args.text ?? '');
      return { args, text };
    },
    template: '<BookTextSearchPanel v-bind="args" v-model:text="text" />',
  }),
} satisfies Meta<typeof BookTextSearchPanel>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Stan początkowy; przycisk mikrofonu widać tylko w przeglądarce z Web Speech API. */
export const Default: Story = {};

export const Searching: Story = {
  args: { text: 'Znajdź mi książkę Rodzinny interes autora Chmielarz', loading: true },
};

export const TooLong: Story = {
  args: { text: 'Znajdź mi książkę '.repeat(30) },
};

/** `bestMatch` zaznaczony i wyróżniony, ale niezatwierdzony. */
export const FindBookBestMatch: Story = {
  args: { text: 'Znajdź mi audiobook Rodzinny interes autora Chmielarz', response: mockTextSearchFindBook },
};

/** `bestMatch === null`: nic nie jest zaznaczone automatycznie. */
export const FindBookAmbiguous: Story = {
  args: { text: 'Znajdź mi książkę Rodzinny interes', response: mockTextSearchFindBookAmbiguous },
};

export const FindBookNothingFound: Story = {
  args: { text: 'Znajdź mi książkę Rodzinny interes', response: mockTextSearchFindBookEmpty },
};

export const FindBookTitleNotRecognized: Story = {
  args: { text: 'Znajdź mi coś fajnego', response: mockTextSearchTitleNotRecognized },
};

/** Import kandydata z BookBeat (wolniejszy, backend używa AI). */
export const ImportingFromBookBeat: Story = {
  args: {
    text: 'Znajdź mi audiobook Rodzinny interes autora Chmielarz',
    response: { ...mockTextSearchFindBook, bestMatch: mockSearchCandidates[2] },
    importLoading: true,
    importingUrl: mockSearchCandidates[2].url,
  },
};

export const SeriesNext: Story = {
  args: { text: 'Znajdź następną książkę z cyklu Bezimienny', response: mockTextSearchSeriesNext },
};

export const SeriesAll: Story = {
  args: { text: 'Znajdź wszystkie książki z cyklu Bezimienny', response: mockTextSearchSeriesAll },
};

export const SeriesAmbiguous: Story = {
  args: { text: 'Znajdź następną książkę z cyklu Bezimienny', response: mockTextSearchSeriesAmbiguous },
};

/** Wariant do okna dialogowego (widok cykli): bez karty, przykłady i placeholder dla wybranego cyklu. */
export const CompactForSeries: Story = {
  args: {
    compact: true,
    examples: buildSeriesExamples('Bezimienny'),
    placeholder: 'Np. znajdź następną książkę z cyklu bezimienny',
    confirmLabel: 'Dodaj wybraną książkę do biblioteki',
    response: mockTextSearchSeriesNext,
  },
};

/** Zdjęcie okładki: lokalna okładka jako miniatura przeanalizowanego zdjęcia. */
const imageState = (overrides: { loading?: boolean; responseFromImage?: boolean } = {}) => ({
  previewUrl: sampleCover,
  loading: false,
  responseFromImage: true,
  ...overrides,
});

/** Przycisk aparatu obok mikrofonu (wyszukiwanie po zdjęciu okładki włączone). */
export const WithImageSearch: Story = {
  args: { image: imageState({ responseFromImage: false }) },
};

export const ImageAnalyzing: Story = {
  args: { loading: true, image: imageState({ loading: true, responseFromImage: false }) },
};

export const ImageFindBook: Story = {
  args: {
    response: { ...mockTextSearchFindBook, query: { ...mockTextSearchFindBook.query, editionType: null } },
    image: imageState(),
  },
};

export const ImageNothingFound: Story = {
  args: { response: mockTextSearchFindBookEmpty, image: imageState() },
};

export const ImageTitleNotRead: Story = {
  args: { response: mockTextSearchTitleNotRecognized, image: imageState() },
};
