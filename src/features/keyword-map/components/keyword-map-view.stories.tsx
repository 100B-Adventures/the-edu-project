import type { Meta, StoryObj } from '@storybook/react';
import { fn } from 'storybook/test';

import { KeywordMapView } from './keyword-map-view';

const keywordNames = [
  '미분',
  '함수',
  '접선',
  '극값',
  '수열',
  '확률',
  '벡터',
  '적분',
  '로그',
  '삼각함수',
] as const;

const keywords = keywordNames.map((name, index) => ({
  id: index + 1,
  name,
  occurrenceCount: (index % 4) + 2,
  noteCount: (index % 4) + 1,
  newKeyword: index === 0,
  notes: [
    {
      pageId: 100 + index,
      nodeId: 200 + index,
      pagePosition: 1,
      noteTitle: '수학 I 개념노트',
    },
  ],
}));

const meta = {
  title: 'Features/KeywordMap/KeywordMapView',
  component: KeywordMapView,
  parameters: { layout: 'fullscreen' },
  decorators: [
    (Story) => (
      <div className="bg-system-background p-section-gap min-h-screen">
        <Story />
      </div>
    ),
  ],
  args: {
    map: {
      mode: 'GRAPH',
      keywords,
      connections: keywords.slice(1).map((keyword) => ({
        sourceId: 1,
        targetId: keyword.id,
        weight: keyword.noteCount,
      })),
    },
    onRename: fn(),
    onDelete: fn(),
  },
} satisfies Meta<typeof KeywordMapView>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Graph: Story = {};

export const ListUntilTen: Story = {
  args: {
    map: { mode: 'LIST', keywords: keywords.slice(0, 4), connections: [] },
  },
};

export const Empty: Story = {
  args: { map: { mode: 'LIST', keywords: [], connections: [] } },
};
