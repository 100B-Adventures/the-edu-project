import type { Meta, StoryObj } from '@storybook/react';

import { Card } from './card';

const meta = {
  title: 'Design System/UI/Card',
  component: Card,
  parameters: { layout: 'centered' },
  args: { className: 'w-80' },
  render: (args) => (
    <Card {...args}>
      <Card.Header>
        <Card.Title>받은 것</Card.Title>
      </Card.Header>
      <Card.Content>선생님이 핀을 남긴 노트예요.</Card.Content>
    </Card>
  ),
} satisfies Meta<typeof Card>;

export default meta;
type Story = StoryObj<typeof meta>;

/** 읽기만 하는 카드. 호버·눌림 반응이 없다. */
export const Static: Story = {};

/** 눌러서 들어가는 카드. 마우스에서는 3px 위로 뜨고 테두리가 바뀌며, 터치에서는 눌린다. 동작 줄이기에서는 이동이 없다. */
export const Interactive: Story = { args: { interactive: true } };
