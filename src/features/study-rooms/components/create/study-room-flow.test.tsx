import { useFormContext } from 'react-hook-form';

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import StudyRoomFlow from './study-room-flow';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn() }),
}));
vi.mock('@tanstack/react-query', () => ({
  useQuery: () => ({ data: undefined }),
  useQueryClient: () => ({}),
}));
vi.mock('@/features/dashboard/hooks/use-update-onboarding', () => ({
  useUpdateTeacherOnboarding: () => ({ sendOnboarding: vi.fn() }),
}));
vi.mock('@/features/study-rooms', async () => {
  const { z } = await import('zod');
  return {
    CreateStudyRoomSchema: z.object({}).passthrough(),
    StudyRoomsQueryKey: {},
    teacherStudyRoomQueryOptions: { teacherDetail: () => ({}) },
    useCreateStudyRoom: () => ({ mutate: vi.fn(), isPending: false }),
  };
});
vi.mock('../sidebar/services/query', () => ({
  useUpdateStudyRoom: () => ({ mutate: vi.fn(), isPending: false }),
}));
vi.mock('@/features/study-rooms/hooks/use-can-submit-edit', () => ({
  useCanSubmitEdit: () => true,
  serializeCharacteristic: () => '',
  normalizeClassFormToForm: () => undefined,
  normalizeModalityToForm: () => undefined,
}));
vi.mock('@/features/study-rooms/hooks/useStepValidate', () => ({
  useStepValidate: () => ({ isStepValid: true }),
}));
vi.mock('@/store', () => ({ useMemberStore: () => null }));
vi.mock('@/features/study-rooms/components/create/ProgressIndicator', () => ({
  default: () => null,
}));
vi.mock('@/features/study-rooms/components/create/StepOne', () => ({
  default: ({ onNext }: { onNext: () => void }) => (
    <button onClick={onNext}>다음</button>
  ),
}));
vi.mock('@/features/study-rooms/components/create/StepTwo', () => ({
  default: function StepTwo({ disabled }: { disabled?: boolean }) {
    const { setValue } = useFormContext();
    const put = (src: string) =>
      setValue('characteristic', {
        type: 'doc',
        content: [{ type: 'image', attrs: { src, isUploading: true } }],
      });
    return (
      <>
        <button onClick={() => put('blob:x')}>올리는 중</button>
        <button onClick={() => put('media://upload-1')}>옛 글</button>
        <button disabled={disabled}>완료</button>
      </>
    );
  },
}));

describe('스터디룸 둘째 단계의 제출 잠금', () => {
  it('[거절] 사진을 올리는 중이면 완료를 잠그고, 옛 글의 표시로는 잠그지 않는다', async () => {
    const user = userEvent.setup();
    render(<StudyRoomFlow mode="create" />);
    await user.click(screen.getByRole('button', { name: '다음' }));

    await user.click(screen.getByRole('button', { name: '올리는 중' }));
    expect(screen.getByRole('button', { name: '완료' })).toBeDisabled();

    await user.click(screen.getByRole('button', { name: '옛 글' }));
    expect(screen.getByRole('button', { name: '완료' })).toBeEnabled();
  });
});
