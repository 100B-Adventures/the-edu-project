import { act, fireEvent, render, screen } from '@testing-library/react';
import { AxiosError } from 'axios';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ReceivedList } from './received-list';

const status = (code: number) =>
  Object.assign(new AxiosError('x'), { response: { status: code } });

describe('ReceivedList 받은 것 상태(시안 E-C1·E-C3·E-C5)', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('T-RL-1 처음 받아 오는 중 5초가 넘으면 "오래 걸리고 있어요"와 다시 불러오기가 붙는다', () => {
    const onRetry = vi.fn();
    render(
      <ReceivedList
        items={[]}
        isLoading
        onRetry={onRetry}
      />
    );
    act(() => {
      vi.advanceTimersByTime(200);
    });
    expect(screen.getByTestId('received-loading')).toBeTruthy();
    expect(screen.queryByTestId('received-slow')).toBeNull();
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(screen.getByTestId('received-slow').textContent).toContain(
      '오래 걸리고 있어요'
    );
    fireEvent.click(screen.getByRole('button', { name: '다시 불러오기' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('T-RL-2 150ms 안에 끝나는 로딩은 뼈대를 그리지 않는다(깜빡임 방지)', () => {
    render(
      <ReceivedList
        items={[]}
        isLoading
      />
    );
    expect(screen.queryByTestId('received-loading')).toBeNull();
  });

  it('T-RL-3 403 은 역할·트랙 안내로, 404 는 존재를 숨기는 "찾을 수 없어요"로 보인다', () => {
    const first = render(
      <ReceivedList
        items={[]}
        isError
        error={status(403)}
      />
    );
    expect(screen.getByText('58일 프로그램 학생 화면이에요')).toBeTruthy();
    first.unmount();
    render(
      <ReceivedList
        items={[]}
        isError
        error={status(404)}
      />
    );
    expect(screen.getByText('찾을 수 없어요')).toBeTruthy();
  });

  it('T-RL-4 그 밖의 오류는 다시 버튼이 있는 불러오지 못했어요 카드', () => {
    render(
      <ReceivedList
        items={[]}
        isError
        error={status(500)}
        onRetry={() => undefined}
      />
    );
    expect(screen.getByText('받은 것을 불러오지 못했어요')).toBeTruthy();
    expect(screen.getByRole('button', { name: '다시' })).toBeTruthy();
  });

  it('T-RL-5 긴 글 카드는 3줄 말줄임 + "더 보기"로 펼치고 접는다', () => {
    const long = '가나다라마바사아자차카타파하'.repeat(14);
    render(
      <ReceivedList
        items={[
          {
            id: 1,
            kind: 'TEACHER_MESSAGE',
            title: long,
            excerpt: long,
            link: { type: 'NONE', params: {} },
            from: null,
          } as never,
        ]}
      />
    );
    const more = screen.getByRole('button', { name: '더 보기' });
    fireEvent.click(more);
    expect(screen.getByRole('button', { name: '접기' })).toBeTruthy();
  });

  it('T-RL-6 M35 단원 번호가 빠진 받은 노트 카드도 눌리고 내 노트로 간다', () => {
    render(
      <ReceivedList
        items={[
          {
            id: 'PIN:n:1',
            kind: 'PIN_NOTE',
            title: '등비수열',
            excerpt: null,
            link: { type: 'NOTE_VIEW', params: { pageId: 5 } },
            from: null,
          } as never,
        ]}
      />
    );
    expect(screen.getByRole('link', { name: '등비수열 열기' })).toHaveAttribute(
      'href',
      '/dashboard/student/unit-notes'
    );
  });
});
