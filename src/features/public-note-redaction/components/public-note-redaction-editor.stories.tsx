import type { Meta, StoryObj } from '@storybook/react';

import { PublicNoteRedactionEditor } from './public-note-redaction-editor';

const meta = {
  title: 'MVP-H/Public Note/PublicNoteRedactionEditor',
  component: PublicNoteRedactionEditor,
  parameters: {
    layout: 'centered',
  },
  decorators: [
    (Story) => (
      <div className="w-full max-w-(--container-dialog-wide) p-section-gap">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof PublicNoteRedactionEditor>;

export default meta;
type Story = StoryObj<typeof meta>;

export const ActualSolutionPng: Story = {
  args: {
    sourceImage: {
      sourceImageId: 'f5d6baf1-0d48-43c9-b42b-33ab80a291f5',
      privateSourceImageUrl: '/mock-solutions/ebsi/4000.png',
      alt: '실제 풀이 이미지',
    },
    onConfirm: () => undefined,
    onCancel: () => undefined,
  },
};

