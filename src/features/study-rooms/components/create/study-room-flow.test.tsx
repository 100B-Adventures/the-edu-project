import { useFormContext } from 'react-hook-form';

import {
  finishUpload,
  startUpload,
} from '@/shared/components/editor/model/upload-registry';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import StudyRoomFlow from './study-room-flow';

const mocks = vi.hoisted(() => ({ create: vi.fn() }));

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
    useCreateStudyRoom: () => ({ mutate: mocks.create, isPending: false }),
  };
});
vi.mock('../sidebar/services/query', () => ({
  useUpdateStudyRoom: () => ({ mutate: vi.fn(), isPending: false }),
}));
vi.mock('@/features/study-rooms/hooks/use-can-submit-edit', async (load) => ({
  ...(await load<object>()),
  useCanSubmitEdit: () => true,
  normalizeClassFormToForm: () => undefined,
  normalizeModalityToForm: () => undefined,
}));
vi.mock('@/features/study-rooms/hooks/useStepValidate', () => ({
  useStepValidate: () => ({ isStepValid: true }),
}));
vi.mock('@/store', () => ({ useMemberStore: () => null }));
const placeholder = (id: string) => ({
  type: 'doc',
  content: [
    {
      type: 'image',
      attrs: { src: 'blob:x', mediaId: id, isUploading: true },
    },
  ],
});

// 첫 단계만 가짜: 편집기 대신 값을 넣는다. 둘째 단계와 진행 표시는 실제 컴포넌트다.
vi.mock('@/features/study-rooms/components/create/StepOne', () => ({
  default: function StepOne({ onNext }: { onNext: () => void }) {
    const { setValue } = useFormContext();
    const fill = () => {
      const options = { shouldValidate: true };
      setValue('name', '이름', options);
      setValue('description', '소개', options);
      setValue('modality', 'ONLINE', options);
      setValue('classForm', 'ONE_ON_ONE', options);
      setValue('subjectType', 'MATH', options);
      setValue('schoolInfo.schoolLevel', 'HIGH', options);
      setValue('schoolInfo.grade', 1, options);
      onNext();
    };
    return (
      <>
        <button
          onClick={() => {
            setValue('characteristic', placeholder(uploadId));
            fill();
          }}
        >
          다음
        </button>
        <button
          onClick={() => setValue('characteristic', placeholder(uploadId))}
        >
          사진 올리기
        </button>
      </>
    );
  },
}));
let uploadId = '';

beforeEach(() => {
  mocks.create.mockClear();
});

describe('스터디룸 둘째 단계의 제출 잠금', () => {
  it.each([
    ['성공', { mediaId: 'm1', isUploading: false }],
    ['실패', null],
  ])(
    '[거절] 올리는 중이면 잠그고, %s로 끝나면 풀리며 보내는 값에 임시 값이 없다',
    async (name, result) => {
      uploadId = `upload-${name}`;
      const user = userEvent.setup();
      startUpload(uploadId);
      render(<StudyRoomFlow mode="create" />);
      await user.click(screen.getByRole('button', { name: '다음' }));

      const done = screen.getByRole('button', { name: '완료' });
      expect(done).toBeDisabled();
      expect(screen.getAllByRole('status')[0]).toHaveTextContent('올리는 중');
      expect(screen.queryByRole('button', { name: /생성 중/ })).toBeNull();

      // 편집기에 결과를 못 넣어도(값이 그대로여도) 업로드가 끝나면 풀린다.
      act(() => finishUpload(uploadId, result));

      expect(screen.queryByRole('status')).toBeNull();
      // 값을 코드로 넣었으므로 한 번 눌러 유효성 검사를 돌린다.
      await user.click(screen.getByTestId('study-room-modality-OFFLINE'));
      await waitFor(() => expect(done).toBeEnabled());
      await user.click(done);

      const sent = mocks.create.mock.calls[0]![0].characteristic as string;
      expect(sent).not.toMatch(/upload-|blob:/);
      expect(sent.includes('media://m1')).toBe(result !== null);
    }
  );

  it('[거절] 첫 단계에서 올리는 중이면 진행 표시로도 넘어가지 못한다', async () => {
    uploadId = 'upload-move';
    const user = userEvent.setup();
    render(<StudyRoomFlow mode="create" />);
    // 한 번 둘째 단계까지 간 뒤 돌아와서 올린다(진행 표시가 열린 상태).
    startUpload(uploadId);
    finishUpload(uploadId, { mediaId: 'm1', isUploading: false });
    await user.click(screen.getByRole('button', { name: '다음' }));
    await user.click(screen.getByRole('button', { name: '이전' }));
    uploadId = 'upload-move-2';
    startUpload(uploadId);
    await user.click(screen.getByRole('button', { name: '사진 올리기' }));

    expect(screen.getByRole('button', { name: '2단계' })).toBeDisabled();
    expect(screen.getByRole('status')).toHaveTextContent('올리는 중');

    act(() => finishUpload(uploadId, null));

    expect(screen.getByRole('button', { name: '2단계' })).toBeEnabled();
  });

  it('[거절] 수정: 올리는 중이면 진행 문구 없이 잠근다', async () => {
    uploadId = 'upload-edit';
    const user = userEvent.setup();
    startUpload(uploadId);
    render(<StudyRoomFlow mode="edit" />);
    await user.click(screen.getByRole('button', { name: '다음' }));

    const edit = screen.getByRole('button', { name: '수정하기' });
    expect(edit).toBeDisabled();
    act(() => finishUpload(uploadId, null));
    expect(edit).toBeEnabled();
  });
});
