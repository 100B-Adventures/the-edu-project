import type { TeacherMaterial } from '@/features/open-challenge/api/teacher-materials-api';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, test, vi } from 'vitest';

import {
  ProgramTeacherMaterials,
  pickTeacherMaterials,
} from './program-teacher-materials';

const photo = (id: string, taughtOn: string): TeacherMaterial => ({
  id,
  kind: 'image',
  title: `${id} 판서 사진`,
  sub: `${taughtOn} 수업 판서 · 김 선생님`,
  thumb: `https://cdn/${id}.png`,
  taughtOn,
});

describe('선생님 수업 자료 → 개념노트 붙이기 (회장 12-21 ⑧)', () => {
  test('TM-1 그날(수업일=일차 날짜) 자료를 먼저, 없으면 가장 최근 세 개', () => {
    const items = [
      photo('a', '2026-11-22'),
      photo('b', '2026-11-20'),
      photo('c', '2026-11-18'),
      photo('d', '2026-11-17'),
    ];
    expect(pickTeacherMaterials(items, '2026-11-20').map((i) => i.id)).toEqual([
      'b',
    ]);
    expect(pickTeacherMaterials(items, '2026-11-19').map((i) => i.id)).toEqual([
      'a',
      'b',
      'c',
    ]);
  });

  test('TM-2 영상 링크·사진 없는 자료는 거른다(거절 입력)', () => {
    const video: TeacherMaterial = {
      id: 'v',
      kind: 'video',
      title: '영상',
      sub: '',
      href: 'https://youtu.be/x',
    };
    expect(pickTeacherMaterials([video], null)).toEqual([]);
    expect(pickTeacherMaterials(undefined, null)).toEqual([]);
  });

  test('TM-3 줄마다 노트에 붙이기가 있고 누르면 그 자료로 불린다', () => {
    const onAttach = vi.fn();
    const item = photo('a', '2026-11-20');
    render(
      <ProgramTeacherMaterials
        items={[item]}
        loading={false}
        attachedIds={[]}
        full={false}
        onAttach={onAttach}
      />
    );
    fireEvent.click(
      screen.getByRole('button', { name: 'a 판서 사진 노트에 붙이기' })
    );
    expect(onAttach).toHaveBeenCalledWith(item);
  });

  test('TM-4 이미 붙인 자료·자리가 꽉 찬 때는 버튼이 눌리지 않는다', () => {
    const item = photo('a', '2026-11-20');
    const { rerender } = render(
      <ProgramTeacherMaterials
        items={[item]}
        loading={false}
        attachedIds={['a']}
        full={false}
        onAttach={vi.fn()}
      />
    );
    expect(
      screen.getByRole('button', { name: 'a 판서 사진 노트에 붙이기' })
    ).toBeDisabled();
    rerender(
      <ProgramTeacherMaterials
        items={[item]}
        loading={false}
        attachedIds={[]}
        full
        onAttach={vi.fn()}
      />
    );
    expect(
      screen.getByRole('button', { name: 'a 판서 사진 노트에 붙이기' })
    ).toBeDisabled();
  });

  test('TM-5 자료가 없으면 빈 상태 글, 불러오는 중이면 다른 글', () => {
    const { rerender } = render(
      <ProgramTeacherMaterials
        items={[]}
        loading={false}
        attachedIds={[]}
        full={false}
        onAttach={vi.fn()}
      />
    );
    expect(screen.getByTestId('p58-teacher-materials-empty')).toHaveTextContent(
      '아직 선생님이 보낸 자료가 없어요'
    );
    rerender(
      <ProgramTeacherMaterials
        items={[]}
        loading
        attachedIds={[]}
        full={false}
        onAttach={vi.fn()}
      />
    );
    expect(screen.getByTestId('p58-teacher-materials-empty')).toHaveTextContent(
      '불러오는 중'
    );
  });

  test('TM-6 줄을 누르면 크게 보기가 열린다', () => {
    render(
      <ProgramTeacherMaterials
        items={[photo('a', '2026-11-20')]}
        loading={false}
        attachedIds={[]}
        full={false}
        onAttach={vi.fn()}
      />
    );
    fireEvent.click(
      screen.getByRole('button', { name: 'a 판서 사진 크게 보기' })
    );
    expect(screen.getByTestId('p58-teacher-material-big')).toHaveAttribute(
      'src',
      'https://cdn/a.png'
    );
  });

  test('TM-8 조회 실패는 빈 목록과 다른 오류 상태이고 다시 시도가 불린다', () => {
    const onRetry = vi.fn();
    render(
      <ProgramTeacherMaterials
        items={[]}
        loading={false}
        error
        onRetry={onRetry}
        attachedIds={[]}
        full={false}
        onAttach={vi.fn()}
      />
    );
    expect(screen.getByRole('alert')).toHaveTextContent('불러오지 못했어요');
    expect(screen.queryByTestId('p58-teacher-materials-empty')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: '다시 시도' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  test('TM-9 로딩 글은 aria-live 이고 붙이기 버튼은 44px 높이 클래스를 가진다', () => {
    const { rerender } = render(
      <ProgramTeacherMaterials
        items={[]}
        loading
        attachedIds={[]}
        full={false}
        onAttach={vi.fn()}
      />
    );
    expect(screen.getByTestId('p58-teacher-materials-empty')).toHaveAttribute(
      'aria-live',
      'polite'
    );
    rerender(
      <ProgramTeacherMaterials
        items={[photo('a', '2026-11-20')]}
        loading={false}
        attachedIds={[]}
        full={false}
        onAttach={vi.fn()}
      />
    );
    expect(
      screen.getByRole('button', { name: 'a 판서 사진 노트에 붙이기' })
    ).toHaveClass('min-h-11');
  });

  test('TM-10 깨진 사진 주소는 회색 칸으로 바뀐다', () => {
    const { container } = render(
      <ProgramTeacherMaterials
        items={[photo('a', '2026-11-20')]}
        loading={false}
        attachedIds={[]}
        full={false}
        onAttach={vi.fn()}
      />
    );
    fireEvent.error(container.querySelector('img') as HTMLImageElement);
    expect(
      screen.getByTestId('p58-teacher-material-thumb-fallback')
    ).toBeInTheDocument();
  });
});
