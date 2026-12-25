import { useFormContext } from 'react-hook-form';

import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { StudyNoteFormProvider } from './form-provider';

vi.mock('@/features/dashboard/studynote/detail/service/query', () => ({
  useStudyNoteDetailQuery: () => ({
    isLoading: false,
    data: {
      title: '수업',
      content: '{"type":"doc","content":[]}',
      studentInfos: [],
      studyRoomId: 7,
      // 서버는 시간대 없는 한국 시각을 준다.
      taughtAt: '2026-12-25T00:00:00',
      visibility: 'TEACHER_ONLY',
    },
  }),
}));

const Probe = () => (
  <p data-testid="taught-at">{useFormContext().getValues('taughtAt')}</p>
);

describe('수업노트 수정 화면의 수업 날짜(M-02)', () => {
  it('T-NOTE-DATE-1 저장된 날짜가 그대로 선다(하루 앞당겨지지 않는다)', () => {
    vi.stubEnv('TZ', 'Asia/Seoul');
    render(
      <StudyNoteFormProvider
        defaultStudyRoomId={7}
        noteId={1}
        isEditMode
      >
        <Probe />
      </StudyNoteFormProvider>
    );
    expect(screen.getByTestId('taught-at')).toHaveTextContent('2026-12-25');
    vi.unstubAllEnvs();
  });
});
