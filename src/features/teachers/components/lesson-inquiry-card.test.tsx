import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { EMPTY_INQUIRY, LessonInquiryCard } from './lesson-inquiry-card';

describe('새 수업 상담 신청서 안내 문장', () => {
  it('T-LESSON-INQUIRY-1 경쟁사 이름 없이 이 신청서가 하는 일을 말한다', () => {
    render(
      <LessonInquiryCard
        draft={EMPTY_INQUIRY}
        onDraft={vi.fn()}
        grade=""
        onGrade={vi.fn()}
        busy={false}
        onSend={vi.fn()}
        sendLabel="상담 신청서 보내기"
      />
    );
    const card = screen.getByTestId('lesson-inquiry-card');
    expect(card).toHaveTextContent(
      '선생님 프로필을 확인하고, 학생에게 필요한 조건을 한 번에 보내세요.'
    );
    expect(card.textContent).not.toMatch(/김과외|숨고|설탭/);
  });
});
