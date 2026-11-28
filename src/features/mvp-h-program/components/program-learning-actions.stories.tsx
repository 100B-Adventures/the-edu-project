import type { Meta, StoryObj } from '@storybook/react';

import { ProgramLearningActionsView } from './program-learning-actions';

const lessonAssignment = {
  assignmentKey: 'LESSON:170',
  type: 'LESSON' as const,
  challengeId: null,
  lessonId: 170,
};

const meta: Meta<typeof ProgramLearningActionsView> = {
  title: 'Program/UI/ProgramLearningActions',
  component: ProgramLearningActionsView,
  args: {
    videoUnlocked: true,
    assignments: [lessonAssignment],
    target: {
      courseId: 9,
      studyRoomId: 31,
      lessonId: 170,
      lessonTitle: '17일차 함수 복습',
    },
    loading: false,
    failed: false,
  },
};

export default meta;
type Story = StoryObj<typeof ProgramLearningActionsView>;

export const Unlocked: Story = {};

export const Locked: Story = {
  args: {
    videoUnlocked: false,
    target: null,
  },
};

export const Loading: Story = {
  args: {
    target: null,
    loading: true,
  },
};

export const Error: Story = {
  args: {
    target: {
      courseId: 9,
      studyRoomId: 31,
      lessonId: null,
      lessonTitle: null,
    },
    failed: true,
  },
};

export const WithChallenge: Story = {
  args: {
    assignments: [
      lessonAssignment,
      {
        assignmentKey: 'CHALLENGE:42',
        type: 'CHALLENGE',
        challengeId: 42,
        lessonId: null,
      },
    ],
  },
};
