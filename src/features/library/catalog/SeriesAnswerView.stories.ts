import SeriesAnswerView from '@/features/library/catalog/SeriesAnswerView.vue';
import {
  mockSeriesAnswerByStatus,
  mockSeriesAnswerEmpty,
  mockSeriesAnswerNext,
  mockSeriesAnswerNextReading,
  mockSeriesAnswerNoNextReading,
  mockSeriesAnswerVolumes,
} from '@/features/library/_shared/storybook/fixtures';
import type { Meta, StoryObj } from '@storybook/vue3-vite';

const meta = {
  title: 'Library/Catalog/SeriesAnswerView',
  component: SeriesAnswerView,
  args: {
    intent: 'SERIES_ALL',
    answer: mockSeriesAnswerVolumes,
    busy: false,
    importingUrl: null,
  },
} satisfies Meta<typeof SeriesAnswerView>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Wszystkie statusy tomów: READ, READING, ON_SHELF, NOT_IN_LIBRARY (+ numer ułamkowy, duplikat, brak numeru). */
export const AllVolumes: Story = {};

export const UnreadVolumes: Story = {
  args: {
    intent: 'SERIES_UNREAD',
    answer: { ...mockSeriesAnswerVolumes, volumes: mockSeriesAnswerVolumes.volumes.filter(v => v.status !== 'READ') },
  },
};

export const UnreadAllRead: Story = {
  args: { intent: 'SERIES_UNREAD', answer: mockSeriesAnswerEmpty },
};

export const NextVolume: Story = {
  args: { intent: 'SERIES_NEXT', answer: mockSeriesAnswerNext },
};

/** lastRead ze statusem READING: etykieta „Teraz czytasz”, tag „Czytam”. */
export const NextVolumeWhileReading: Story = {
  args: { intent: 'SERIES_NEXT', answer: mockSeriesAnswerNextReading },
};

export const ImportInProgress: Story = {
  args: {
    intent: 'SERIES_NEXT',
    answer: mockSeriesAnswerNext,
    busy: true,
    importingUrl: mockSeriesAnswerNext.next?.url ?? null,
  },
};

export const SeriesNameMissing: Story = {
  args: { intent: 'SERIES_NEXT', answer: mockSeriesAnswerByStatus.SERIES_NAME_MISSING },
};

export const SeriesNotFound: Story = {
  args: { intent: 'SERIES_ALL', answer: mockSeriesAnswerByStatus.SERIES_NOT_FOUND },
};

export const AmbiguousSeries: Story = {
  args: { intent: 'SERIES_NEXT', answer: mockSeriesAnswerByStatus.AMBIGUOUS_SERIES },
};

export const NoSupportedSource: Story = {
  args: { intent: 'SERIES_ALL', answer: mockSeriesAnswerByStatus.NO_SUPPORTED_SOURCE },
};

export const SourceUnavailable: Story = {
  args: { intent: 'SERIES_ALL', answer: mockSeriesAnswerByStatus.SOURCE_UNAVAILABLE },
};

export const NotOrdered: Story = {
  args: { intent: 'SERIES_NEXT', answer: mockSeriesAnswerByStatus.NOT_ORDERED },
};

export const NoNextVolume: Story = {
  args: { intent: 'SERIES_NEXT', answer: mockSeriesAnswerByStatus.NO_NEXT_VOLUME },
};

/** Czytany jest ostatni znany tom: „Czytasz ostatni znany tom…” + karta „Teraz czytasz”. */
export const NoNextVolumeWhileReading: Story = {
  args: { intent: 'SERIES_NEXT', answer: mockSeriesAnswerNoNextReading },
};
