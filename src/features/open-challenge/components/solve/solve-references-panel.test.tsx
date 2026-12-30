import { FloatingWindowHead } from '@/features/edit-shell/components/window-head';
import { REFERENCE_STICK_EVENT } from '@/features/edit-shell/model/head-actions';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { SolveReferencesPanel } from './solve-references-panel';

const materials = vi.hoisted(() => ({
  state: {
    data: undefined as unknown,
    isPending: false,
    isError: false,
  },
}));

vi.mock('../../hooks/use-teacher-materials', () => ({
  useTeacherMaterials: () => materials.state,
}));

vi.mock('@/shared/components/ui', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  showBottomToast: vi.fn(),
}));

const teacherData = [
  {
    id: 'teacher-link-3',
    kind: 'video',
    title: '도함수 정의 3분 정리',
    sub: '김지훈 선생님 · 교무실 영상',
    thumb: null,
    href: 'https://youtu.be/abc123',
  },
  {
    id: 'teacher-board-4',
    kind: 'image',
    title: '미분계수 판서 사진',
    sub: '11/17 수업 판서 · 김지훈 선생님',
    thumb: 'https://cdn.example/board.png',
    href: null,
  },
];

describe('참고자료 창 교무실 자료 탭 (A091)', () => {
  beforeEach(() => {
    materials.state = { data: teacherData, isPending: false, isError: false };
  });

  it('[REF-1] 교무실 자료가 개수와 함께 목록으로 보이고 첫 자료가 미리보기에 뜬다', () => {
    render(<SolveReferencesPanel photos={[]} />);
    expect(screen.getByTestId('ref-tab-teacher')).toHaveTextContent(
      '교무실 자료2'
    );
    expect(screen.getAllByTestId('ref-item')).toHaveLength(2);
    expect(screen.getByTestId('ref-viewer')).toHaveTextContent(
      '도함수 정의 3분 정리'
    );
    // 영상은 유튜브 썸네일을 미리보기로 쓴다
    expect(screen.getByAltText('도함수 정의 3분 정리')).toHaveAttribute(
      'src',
      'https://i.ytimg.com/vi/abc123/hqdefault.jpg'
    );
  });

  it('[REF-2] 교무실 자료는 지우기 단추가 없다(내 자료만 지운다)', () => {
    render(<SolveReferencesPanel photos={[]} />);
    expect(screen.queryByLabelText(/지우기/)).not.toBeInTheDocument();
  });

  it('[REF-3] 자료가 하나도 없으면 빈 안내가 보이고 미리보기는 없다', () => {
    materials.state = { data: [], isPending: false, isError: false };
    render(<SolveReferencesPanel photos={[]} />);
    expect(screen.getByTestId('ref-empty')).toHaveTextContent(
      '교무실에서 올린 자료가 아직 없어요'
    );
    expect(screen.queryByTestId('ref-viewer')).not.toBeInTheDocument();
  });

  it('[REF-4] 목록을 불러오지 못하면 그 사실을 알린다(빈 목록으로 덮지 않는다)', () => {
    materials.state = { data: undefined, isPending: false, isError: true };
    render(<SolveReferencesPanel photos={[]} />);
    expect(screen.getByTestId('ref-empty')).toHaveTextContent(
      '불러오지 못했어요'
    );
  });

  it('[REF-5] 페이지에 붙이기를 누르면 고른 자료가 붙이기 함수로 넘어간다', async () => {
    const onAttach = vi.fn();
    render(
      <SolveReferencesPanel
        photos={[]}
        onAttach={onAttach}
      />
    );
    await userEvent.click(
      screen.getByLabelText('미분계수 판서 사진 페이지에 붙이기')
    );
    expect(onAttach).toHaveBeenCalledWith({
      id: 'teacher-board-4',
      title: '미분계수 판서 사진',
      kind: 'image',
      thumb: 'https://cdn.example/board.png',
      href: undefined,
    });
    await userEvent.click(screen.getByTestId('ref-stick'));
    expect(onAttach).toHaveBeenLastCalledWith(
      expect.objectContaining({ id: 'teacher-link-3', kind: 'video' })
    );
  });

  it('[REF-6] 목록은 시안 .rgrid 처럼 2열 격자이고 고른 칸만 강조되며 종류 표시가 붙는다', () => {
    render(<SolveReferencesPanel photos={[]} />);
    expect(screen.getByLabelText('참고 자료 목록')).toHaveClass('grid-cols-2');
    const items = screen.getAllByTestId('ref-item');
    expect(items[0]).toHaveAttribute('data-on', 'true');
    expect(items[1]).toHaveAttribute('data-on', 'false');
    expect(items[0]).toHaveTextContent('영상');
    expect(items[1]).toHaveTextContent('사진');
  });
});

describe('3.1.11 참고자료 창(시안 solve.html #w-ref)', () => {
  it('[REF-HEAD-3111] 창 머리의 붙이기 신호를 받으면 크게 보이는 자료를 붙인다', () => {
    const onAttach = vi.fn();
    render(
      <SolveReferencesPanel
        photos={[]}
        onAttach={onAttach}
      />
    );
    act(() => {
      window.dispatchEvent(new Event(REFERENCE_STICK_EVENT));
    });
    expect(onAttach).toHaveBeenCalledTimes(1);
    screen
      .getAllByRole('tab')
      .forEach((tab) => expect(tab).toHaveClass('whitespace-nowrap'));
  });
});

describe('3.1.11 참고자료 창 머리 단추', () => {
  it('[REF-HEAD-CLICK-3111] 머리의 붙이기를 눌러 붙이고, 붙이기·떼기는 휴대폰 폭에서 숨는다', async () => {
    const onAttach = vi.fn();
    const noop = vi.fn();
    render(
      <>
        <FloatingWindowHead
          panelId="references"
          label="참고자료"
          title="참고자료"
          solveScreen
          sheetOnly={false}
          fullscreen={false}
          enlarged={false}
          collapsed={false}
          front
          onEnlarge={noop}
          onCollapse={noop}
          onClose={noop}
          onDock={noop}
          onFullscreen={noop}
        />
        <SolveReferencesPanel
          photos={[]}
          onAttach={onAttach}
        />
      </>
    );
    await userEvent.click(
      screen.getByRole('button', { name: '고른 자료 페이지에 붙이기' })
    );
    expect(onAttach).toHaveBeenCalledTimes(1);
    expect(
      screen.getByRole('button', { name: '참고자료 오른쪽에 붙이기' })
    ).toHaveClass('max-shell:hidden');
  });
});
