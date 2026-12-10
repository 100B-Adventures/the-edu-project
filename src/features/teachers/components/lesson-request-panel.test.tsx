import { backendExtras } from '@/features/mvp-h-slice3/api/backend-extras';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import {
  LessonRequestPanel,
  lessonRequestNotice,
} from './lesson-request-panel';

describe('1:1 수업 신청서(3.1.9 lesson-teacher.html sheetC·대기)', () => {
  it('T-ELM-LT2 보내면 승인 대기로 바뀌고 신청 내용을 서버에 넘긴다', async () => {
    vi.spyOn(backendExtras, 'mentorTeacherId').mockResolvedValue(9);
    const send = vi
      .spyOn(backendExtras, 'sendLessonRequest')
      .mockResolvedValue('SENT');
    render(<LessonRequestPanel />);
    const button = screen.getByRole('button', { name: '신청서 보내기' });
    expect(button).toBeDisabled();
    fireEvent.change(screen.getByLabelText('신청 내용'), {
      target: { value: '고2 수학 미적분이 어려워요' },
    });
    fireEvent.click(button);
    await waitFor(() =>
      expect(screen.getByTestId('lesson-request-waiting')).toHaveTextContent(
        '승인 대기'
      )
    );
    expect(send).toHaveBeenCalledWith({
      teacherId: 9,
      message: '고2 수학 미적분이 어려워요',
      preferredTime: undefined,
    });
  });
  it('T-ELM-LT2 거절: 중복·로그인·실패마다 이유 문구가 보인다', () => {
    expect(lessonRequestNotice('ALREADY_PENDING')).toContain('이미 보낸 신청');
    expect(lessonRequestNotice('LOGIN')).toContain('로그인');
    expect(lessonRequestNotice('FAILED')).toContain('보내지 못했어요');
    expect(lessonRequestNotice(null)).toBeNull();
  });
});
