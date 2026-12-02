import { PinOverlay } from '@/features/note-pin/ui/pin-overlay';
import type { Meta, StoryObj } from '@storybook/react';

const meta = {
  title: 'note-pin/PinOverlay',
  component: PinOverlay,
  parameters: { layout: 'centered' },
  tags: ['autodocs'],
} satisfies Meta<typeof PinOverlay>;

export default meta;
type Story = StoryObj<typeof meta>;

/** 선생님 핀 둘(하나는 해결됨)과 AI 핀 하나. 좌표는 그림 기준 0~1. */
export const Default: Story = {
  args: {
    pins: [
      { index: 1, x: 0.24, y: 0.3, resolved: false, kind: 'TEACHER' },
      { index: 2, x: 0.56, y: 0.62, resolved: true, kind: 'TEACHER' },
      { index: 3, x: 0.7, y: 0.2, resolved: false, kind: 'AI' },
    ],
    children: <div className="bg-gray-3 h-80 w-64 border" />,
  },
};

export const TeacherCanTap: Story = {
  args: {
    ...Default.args,
    onImageTap: () => {},
  },
};
