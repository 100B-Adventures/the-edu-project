import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { slice3Repository } from '../../api/slice3.repository';
import type { Declaration } from '../../model/types';
import { DeclarationComposer } from './declaration-composer';

const stored = {
  id: 5,
  kind: 'RESOLVE',
  body: '한 줄',
  redactedPreview: '한 줄',
  visibility: 'PRIVATE',
  evalStatus: 'NONE',
  evaluation: null,
} as Declaration;

const open = () =>
  render(
    <DeclarationComposer
      kind="RESOLVE"
      onKindChange={() => undefined}
      onChanged={() => undefined}
    />
  );

describe('자기선언 쓰기 칸 A053·A211(시안 declare.html)', () => {
  it('T-DCL-A053 이번 주 기록 함께 보이기는 기본 꺼짐이고, 켜고 저장하면 서버에 켠다', async () => {
    vi.spyOn(slice3Repository, 'createDeclaration').mockResolvedValue(stored);
    const weekly = vi
      .spyOn(slice3Repository, 'setDeclarationWeeklyLog')
      .mockResolvedValue({ ...stored, showWeeklyLog: true });
    open();
    const toggle = screen.getByTestId('declare-weekly-toggle');
    expect(toggle).toHaveAttribute('role', 'switch');
    expect(toggle).toHaveAttribute('aria-checked', 'false');
    expect(toggle).toHaveTextContent(
      '꺼져 있어요 · 기록이 없는 주는 표시하지 않아요'
    );
    fireEvent.click(toggle);
    expect(toggle).toHaveTextContent('켜졌어요');
    expect(toggle).toHaveAttribute('aria-checked', 'true');
    fireEvent.change(screen.getByLabelText('자기선언 한 줄과 본문'), {
      target: { value: '한 줄' },
    });
    fireEvent.click(screen.getByRole('button', { name: '나만 보기로 저장' }));
    await waitFor(() =>
      expect(weekly).toHaveBeenCalledWith(5, 'PRIVATE', true)
    );
  });
  it('T-DCL-A053 거절: 켜지 않으면 서버 호출이 없다', async () => {
    vi.spyOn(slice3Repository, 'createDeclaration').mockResolvedValue(stored);
    const weekly = vi.spyOn(slice3Repository, 'setDeclarationWeeklyLog');
    weekly.mockClear();
    open();
    fireEvent.change(screen.getByLabelText('자기선언 한 줄과 본문'), {
      target: { value: '한 줄' },
    });
    fireEvent.click(screen.getByRole('button', { name: '나만 보기로 저장' }));
    await screen.findByText('나만 보기로 저장했어요');
    expect(weekly).not.toHaveBeenCalled();
  });
  it('T-DCL-A211 공개 이름 칩을 고르면 미리보기가 바뀌고 표시 안 함이면 익명만 남는다', () => {
    open();
    fireEvent.click(screen.getByRole('button', { name: '검정고시 준비' }));
    expect(screen.getByTestId('declare-preview')).toHaveTextContent(
      '익명 · 검정고시 준비'
    );
    fireEvent.click(screen.getByRole('button', { name: '표시 안 함' }));
    expect(screen.getByTestId('declare-preview')).not.toHaveTextContent(
      '검정고시 준비'
    );
    expect(screen.getByTestId('declare-preview')).toHaveTextContent('익명');
    expect(screen.queryByTestId('declare-name-note')).toBeNull();
  });
  it('T-DCL-A211b 이름 칩을 골랐는데 공개 카드에는 안 나가면 그 사실을 알려 준다', () => {
    open();
    fireEvent.click(screen.getByRole('button', { name: '검정고시 준비' }));
    expect(screen.getByTestId('declare-name-note')).toHaveTextContent(
      '공개 카드에는 아직 고른 이름이 안 나가요'
    );
  });

  it('T-DCL-E1 비어 있는 채로 저장을 누르면 "한 줄 이상 써요"가 보이고 저장 요청은 가지 않는다', async () => {
    const create = vi
      .spyOn(slice3Repository, 'createDeclaration')
      .mockResolvedValue(stored);
    create.mockClear();
    open();
    expect(screen.queryByTestId('declare-empty-alert')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: '나만 보기로 저장' }));
    expect(await screen.findByTestId('declare-empty-alert')).toHaveTextContent(
      '한 줄 이상 써요'
    );
    expect(create).not.toHaveBeenCalled();
  });

  it('T-DCL-E1 거절: 한 줄이라도 쓰면 경고가 사라진다', async () => {
    open();
    fireEvent.click(screen.getByRole('button', { name: '나만 보기로 저장' }));
    expect(
      await screen.findByTestId('declare-empty-alert')
    ).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('자기선언 한 줄과 본문'), {
      target: { value: '틀린 문제는 백지로 두지 않는다' },
    });
    expect(screen.queryByTestId('declare-empty-alert')).toBeNull();
  });

  it('T-379-DCL-1 스위치 손잡이가 보이고 켜면 켜진 색·위치가 되며 글은 줄바꿈된다', () => {
    open();
    const toggle = screen.getByRole('switch', {
      name: /이번 주 기록 함께 보이기/,
    });
    const track = screen.getByTestId('declare-weekly-track');
    expect(toggle).toHaveClass('whitespace-normal', 'w-full', 'min-w-0');
    expect(track).toHaveClass('w-12', 'h-7', 'bg-odok-switch-off');
    expect(track.firstElementChild).not.toHaveClass('translate-x-5');
    fireEvent.click(toggle);
    expect(track).toHaveClass('bg-odok-acc');
    expect(track.firstElementChild).toHaveClass('translate-x-5');
  });

  it('T-379-DCL-6 스위치 이름은 켜고 꺼도 같고 상태 설명은 설명으로 읽힌다', () => {
    open();
    const toggle = screen.getByRole('switch', {
      name: '이번 주 기록 함께 보이기',
    });
    expect(toggle).toHaveAccessibleDescription(
      '꺼져 있어요 · 기록이 없는 주는 표시하지 않아요'
    );
    fireEvent.click(toggle);
    expect(toggle).toHaveAccessibleName('이번 주 기록 함께 보이기');
    expect(toggle).toHaveAccessibleDescription(
      '켜졌어요 · 기록이 있는 주만 공개 글에 함께 보여요'
    );
  });

  it('T-379-DCL-2 공개 이유는 노트 바탕의 점 목록 두 줄이다', () => {
    open();
    const box = screen.getByTestId('declare-disclosure');
    expect(box).toHaveClass('bg-odok-why-bg', 'border');
    expect(box.querySelectorAll('li')).toHaveLength(2);
    expect(box.querySelector('li')).toHaveClass('before:bg-odok-acc');
  });

  it('T-379-DCL-3 저장 단추 둘은 세로로 쌓이고 전체 폭이다', () => {
    open();
    expect(screen.getByTestId('declare-actions')).toHaveClass('flex-col');
    for (const name of ['공개하고 다짐하기', '나만 보기로 저장'])
      expect(screen.getByRole('button', { name })).toHaveClass('w-full');
  });

  it('T-379-DCL-4 사진이 없으면 미리보기에 그 사실을 적는다', () => {
    open();
    expect(screen.getByTestId('declare-preview-nophoto')).toHaveTextContent(
      '사진 없이 다짐만 공개돼요'
    );
  });
});

describe('3.1.11 이름 칩 자리(시안 declare.html)', () => {
  it('T-DCL-3111 이름 칩은 공개될 모습 카드 안에 있고 고른 칩은 검정 바탕이다', () => {
    open();
    const chip = screen.getByRole('button', { name: '검정고시 준비' });
    fireEvent.click(chip);
    expect(
      screen.getByTestId('declare-preview').parentElement
    ).toContainElement(screen.getByTestId('declare-name-chips'));
    expect(chip).toHaveClass('bg-text-main');
  });
});
