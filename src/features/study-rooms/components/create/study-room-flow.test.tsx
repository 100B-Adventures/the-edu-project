import { useFormContext } from 'react-hook-form';

import {
  finishUpload,
  startUpload,
} from '@/shared/components/editor/model/upload-registry';
import { act, render, screen } from '@testing-library/react';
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
  default: function StepOne({ onNext }: { onNext: () => void }) {
    const { setValue } = useFormContext();
    return (
      <button
        onClick={() => {
          setValue('characteristic', {
            type: 'doc',
            content: [
              {
                type: 'image',
                attrs: {
                  src: 'blob:x',
                  mediaId: 'upload-s',
                  isUploading: true,
                },
              },
            ],
          });
          onNext();
        }}
      >
        다음
      </button>
    );
  },
}));

// 둘째 단계는 실제 컴포넌트로 문구까지 본다.
describe('스터디룸 둘째 단계의 제출 잠금', () => {
  it.each([
    ['create', '완료'],
    ['edit', '수정하기'],
  ] as const)(
    '[거절] %s: 올리는 중이면 안내하며 잠그고, 진행 문구는 쓰지 않는다',
    async (mode, label) => {
      const user = userEvent.setup();
      startUpload('upload-s');
      render(<StudyRoomFlow mode={mode} />);
      await user.click(screen.getByRole('button', { name: '다음' }));

      expect(screen.getByRole('button', { name: label })).toBeDisabled();
      expect(screen.getByRole('status')).toHaveTextContent('올리는 중');
      expect(
        screen.queryByRole('button', { name: /생성 중|수정 중/ })
      ).toBeNull();

      // 편집기에 결과를 못 넣어도(값이 그대로여도) 업로드가 끝나면 풀린다.
      act(() => finishUpload('upload-s', { isUploading: false }));

      expect(screen.queryByRole('status')).toBeNull();
      if (mode === 'edit')
        expect(screen.getByRole('button', { name: label })).toBeEnabled();
    }
  );
});
