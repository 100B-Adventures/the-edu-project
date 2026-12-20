import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, test } from 'vitest';

import { PaperFocusSlot } from '@/features/edit-shell/components/paper-focus';

import { NoteStageFrame } from './note-stage-frame';

describe('NoteStageFrame 집중 (note.write·note.view 공통)', () => {
  afterEach(() => {
    try {
      window.localStorage.clear();
    } catch {
      /* 저장소 없음 */
    }
    document.documentElement.removeAttribute('data-paper-focus');
  });

  const frame = () => (
    <NoteStageFrame
      full={false}
      wide={false}
      header={<PaperFocusSlot />}
      body={<p>종이</p>}
      floating={null}
    />
  );

  test('T-NOTE-FOCUS-1 머리 줄 집중 단추를 누르면 얇은 줄이 뜨고 집중 끄기로 돌아온다', () => {
    render(frame());
    fireEvent.click(screen.getByRole('button', { name: '집중' }));
    expect(screen.getByTestId('paper-focus-strip')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '집중 끄기' }));
    expect(screen.queryByTestId('paper-focus-strip')).not.toBeInTheDocument();
  });

  test('T-NOTE-FOCUS-2 틀 밖에서는 집중 단추를 그리지 않는다(거절)', () => {
    render(<PaperFocusSlot />);
    expect(screen.queryByRole('button', { name: '집중' })).toBeNull();
  });
});
