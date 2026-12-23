import { useContext } from 'react';

import { EditShell } from '@/features/edit-shell/components/edit-shell';
import { EditShellActionsContext } from '@/features/edit-shell/model/shell-actions';
import { SolveTimer } from '@/features/open-challenge/components/solve/solve-header-actions';
import { QuestSection } from '@/features/review/components/review-panels';
import { PadTags } from '@/features/solution-note/components/solution-note-problem';
import { fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { OVERVIEW, renderWithQuery } from '../mvp-h-slice1/helpers';

vi.mock('@/features/edit-shell/components/concept-note-panel', () => ({
  ConceptNotePanel: () => <div>개념노트 내용</div>,
}));

const FocusToggle = () => {
  const shell = useContext(EditShellActionsContext);
  return (
    <button
      type="button"
      data-testid="focus-toggle"
      onClick={() => shell?.setFocus(!shell.focus)}
    >
      집중
    </button>
  );
};

const firePointer = (
  target: Element | Window,
  type: string,
  clientX: number,
  clientY: number,
  pointer: { pointerId?: number; pointerType?: string } = {}
) => {
  const event = new MouseEvent(type, {
    bubbles: true,
    cancelable: true,
    clientX,
    clientY,
  });
  // jsdom 에는 PointerEvent 가 없어 포인터 속성을 얹는다
  Object.entries(pointer).forEach(([key, value]) =>
    Object.defineProperty(event, key, { value })
  );
  return fireEvent(target, event);
};

const quietly = (name: string) =>
  screen.getByRole('button', { name }).parentElement?.className ?? '';

describe('DQA25 학생 풀이·오늘 화면 (디자인 QA ec42e91, 시안 v3.1.13)', () => {
  beforeEach(() => {
    localStorage.clear();
    delete document.documentElement.dataset.paperFocus;
  });

  it('D25-1 집중 모드는 머리 줄을 완전히 치우고 위 띠에 제목·남은 시간·전체 화면·집중 끄기를 둔다', async () => {
    const user = userEvent.setup();
    renderWithQuery(
      <EditShell
        rail={{ screen: 'solve' }}
        focusTitle="문제 풀이"
        defaultView="paper"
        titleSlot={<FocusToggle />}
        statusSlot={<SolveTimer />}
      >
        필기
      </EditShell>
    );
    await user.click(screen.getByTestId('focus-toggle'));
    // 'hidden' 만으로는 풀이 화면의 flex 클래스가 덮어써 머리가 남았다
    expect(screen.getByTestId('edit-shell-header')).toHaveClass('hidden!');
    const strip = screen.getByTestId('focus-strip');
    expect(strip).toHaveTextContent('문제 풀이');
    expect(strip).toHaveTextContent('전체 화면');
    expect(screen.getByTestId('focus-strip-sub')).toHaveTextContent(
      /남은 시간 \d\d:\d\d/
    );
  });

  it('D25-2 떠 있는 창 머리에 보이는 것은 크게 · 접기 · 닫기이고, 전체 화면은 크게를 누르면 나타난다', async () => {
    const user = userEvent.setup();
    Object.defineProperty(window, 'innerWidth', {
      value: 1440,
      configurable: true,
    });
    renderWithQuery(<EditShell rail={{ screen: 'solve' }}>필기</EditShell>);
    await user.click(screen.getByTestId('edit-rail-concept-note'));
    expect(quietly('개념노트 오른쪽에 붙이기')).toContain('sr-only');
    expect(quietly('개념노트 전체 화면')).toContain('sr-only');
    expect(quietly('개념노트 크게')).not.toContain('sr-only');
    expect(quietly('개념노트 접기')).not.toContain('sr-only');
    await user.click(screen.getByRole('button', { name: '개념노트 크게' }));
    expect(quietly('개념노트 전체 화면')).not.toContain('sr-only');
  });

  it('D25-3 붙은 창 머리를 끌면 떨어지고(떼기 단추 없이), 6px 미만은 그대로다(시안 _notekit.js:39)', async () => {
    const user = userEvent.setup();
    Object.defineProperty(window, 'innerWidth', {
      value: 1440,
      configurable: true,
    });
    renderWithQuery(<EditShell rail={{ screen: 'solve' }}>필기</EditShell>);
    await user.click(screen.getByTestId('edit-rail-concept-note'));
    await user.click(
      screen.getByRole('button', { name: '개념노트 오른쪽에 붙이기' })
    );
    expect(quietly('개념노트 창 떼기')).toContain('sr-only');
    const head = screen.getByTestId('docked-head-concept-note');
    firePointer(head, 'pointerdown', 1100, 100);
    firePointer(window, 'pointermove', 1097, 100);
    expect(screen.queryByTestId('floating-concept-note')).toBeNull();
    firePointer(window, 'pointermove', 700, 200);
    firePointer(window, 'pointerup', 700, 200);
    expect(screen.getByTestId('floating-concept-note').style.left).toBe(
      '600px'
    );
  });

  const dockNoteByUser = async () => {
    const user = userEvent.setup();
    Object.defineProperty(window, 'innerWidth', {
      value: 1024,
      configurable: true,
    });
    renderWithQuery(<EditShell rail={{ screen: 'solve' }}>필기</EditShell>);
    await user.click(screen.getByTestId('edit-rail-concept-note'));
    await user.click(
      screen.getByRole('button', { name: '개념노트 오른쪽에 붙이기' })
    );
    return screen.getByTestId('docked-head-concept-note');
  };
  const finger = { pointerId: 7, pointerType: 'touch' };

  it('D25-6 터치: 붙은 창 머리는 브라우저 화면 이동을 막고, 손가락으로 끌면(아래쪽 10px 도) 떨어져 따라온다', async () => {
    const head = await dockNoteByUser();
    expect(head).toHaveClass('shell:touch-none');
    // preventDefault: dispatch 결과가 false
    expect(firePointer(head, 'pointerdown', 900, 100, finger)).toBe(false);
    // 다른 포인터(손바닥·펜)의 움직임은 따라가지 않는다
    firePointer(window, 'pointermove', 300, 300, { pointerId: 8 });
    expect(screen.queryByTestId('floating-concept-note')).toBeNull();
    firePointer(window, 'pointermove', 900, 110, finger);
    firePointer(window, 'pointermove', 600, 200, finger);
    firePointer(window, 'pointerup', 600, 200, finger);
    expect(screen.getByTestId('floating-concept-note').style.left).toBe(
      '500px'
    );
  });

  it('D25-7 터치: 끌기가 취소(pointercancel)되면 다음 필기 획이 창을 끌고 가지 않는다', async () => {
    const head = await dockNoteByUser();
    firePointer(head, 'pointerdown', 900, 100, finger);
    firePointer(window, 'pointercancel', 900, 100, finger);
    firePointer(window, 'pointermove', 300, 300, finger);
    expect(screen.queryByTestId('floating-concept-note')).toBeNull();
    expect(screen.getByTestId('docked-head-concept-note')).toBeInTheDocument();
  });

  it('D25-4 필기 칸 이름표: 틀리고 백지 전이면 "1회독 전", 맞으면 "맞혔어요 · 1회독"', () => {
    const base = { labels: ['SUBMITTED_BEFORE_EXPLANATION'] };
    const { rerender } = renderWithQuery(
      <PadTags
        detail={
          {
            ...base,
            isCorrect: false,
            wrongAnswer: { reviewCount: 0 },
          } as never
        }
      />
    );
    expect(screen.getByTestId('note-pad-tags')).toHaveTextContent(
      '해설 보기 전 제출1회독 전 · 백지 다시 풀기 남음'
    );
    rerender(<PadTags detail={{ ...base, isCorrect: true } as never} />);
    expect(screen.getByTestId('note-pad-tags')).toHaveTextContent(
      '맞혔어요 · 1회독'
    );
  });

  it('D25-5 퀘스트 문제 그림을 못 받으면 깨진 그림 대신 "다시" 카드, 누르면 그림을 다시 그린다', () => {
    renderWithQuery(
      <QuestSection
        quest={OVERVIEW.quest as never}
        onOpen={() => undefined}
      />
    );
    fireEvent.error(
      screen.getAllByTestId('quest-thumb')[0]!.querySelector('img')!
    );
    const card = screen.getByTestId('quest-thumb-error');
    expect(card).toHaveTextContent('문제 이미지를 불러오지 못했어요');
    fireEvent.click(screen.getByRole('button', { name: '다시' }));
    expect(screen.queryByTestId('quest-thumb-error')).toBeNull();
  });
});
