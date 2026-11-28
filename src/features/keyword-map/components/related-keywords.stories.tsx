import type { Meta, StoryObj } from '@storybook/react';

import { RelatedKeywordLinks } from './related-keywords';

const meta = {
  title: 'Features/KeywordMap/RelatedKeywordLinks',
  component: RelatedKeywordLinks,
  args: {
    keywords: [
      { id: 1, name: '미분', weight: 4 },
      { id: 2, name: '접선', weight: 3 },
      { id: 3, name: '극값', weight: 2 },
    ],
  },
} satisfies Meta<typeof RelatedKeywordLinks>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Empty: Story = { args: { keywords: [] } };
