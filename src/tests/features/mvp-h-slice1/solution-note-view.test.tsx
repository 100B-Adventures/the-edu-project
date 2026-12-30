import {
  ExplanationText,
  SolutionNoteView,
} from '@/features/solution-note/components/solution-note-view';
import { attachPhoto } from '@/tests/attach-photo';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { renderWithQuery } from './helpers';
import { mocks } from './solution-note-view.mocks';
import {
  DETAIL,
  EXPLANATION,
  STORED_DETAIL,
  resetMocks,
} from './solution-note-view.shared';

const uploadPhoto = vi.hoisted(() => vi.fn());
vi.mock(
  '@/shared/components/drawing/model/upload-ink-photo',
  async (importOriginal) => ({
    ...(await importOriginal<
      typeof import('@/shared/components/drawing/model/upload-ink-photo')
    >()),
    uploadInkPhoto: uploadPhoto,
  })
);
vi.mock('@/shared/components/ui/bottom-toast', () => ({
  showBottomToast: vi.fn(),
  dismissBottomToast: vi.fn(),
}));
vi.mock('@/entities/handwriting', async () =>
  (await import('./solution-note-view.mocks')).factory0()
);
vi.mock('@/shared/api', async () =>
  (await import('./solution-note-view.mocks')).factory1()
);
vi.mock('next/navigation', async () =>
  (await import('./solution-note-view.mocks')).factory2()
);
vi.mock('@/features/open-challenge/hooks/use-open-challenge', async () =>
  (await import('./solution-note-view.mocks')).factory3()
);
vi.mock('@/shared/components/drawing', async (importOriginal) =>
  (await import('./solution-note-view.mocks')).factory4(importOriginal)
);
vi.mock('@/shared/components/drawing/model/drawing-storage', async () =>
  (await import('./solution-note-view.mocks')).factory5()
);

describe('시험 항목 S21 제출 뒤 두 칸 풀이노트', () => {
  beforeEach(resetMocks);

  it('S21-1 내 풀이와 해설 두 칸을 같은 화면에 보이고 다른 곳 개수를 적는다', async () => {
    renderWithQuery(<SolutionNoteView solutionNoteId={3} />);
    expect(
      await screen.findByRole('region', { name: '풀이 칸' })
    ).toBeInTheDocument();
    expect(
      await screen.findByRole('region', { name: '해설' })
    ).toBeInTheDocument();
    expect(await screen.findByText(/공차를 구한다/)).toBeInTheDocument();
    expect(screen.getByTestId('diff-count')).toHaveTextContent('다른 곳 1');
    // 풀이노트 공개는 이번 범위 밖이라 '익명 공개' 단추가 없다(PRD 3.1.9 1160·1364·1461행, 컨트롤러 결정 12-20)
    expect(
      screen.queryByRole('link', { name: '익명 공개' })
    ).not.toBeInTheDocument();
  });

  it('S21-2 막힌 이유 칩을 누르면 stuck-reasons 전체 교체 PUT 을 부른다', async () => {
    const user = userEvent.setup();
    mocks.put.mockResolvedValue({
      reasons: ['TOOK_LONG'],
      suggestImport: false,
    });
    renderWithQuery(<SolutionNoteView solutionNoteId={3} />);
    const chips = await screen.findAllByTestId('stuck-chip');
    await user.click(chips[0]!);
    await waitFor(() => expect(mocks.put).toHaveBeenCalled());
    expect(mocks.put.mock.calls[0]![0]).toBe(
      '/student/solution-notes/3/stuck-reasons'
    );
    expect(mocks.put.mock.calls[0]![1]).toEqual({ reasons: ['TOOK_LONG'] });
  });

  it('S21-9 해설은 POST 로 열람하고 GET 으로는 부르지 않는다 (교차 리뷰 P1-2)', async () => {
    renderWithQuery(<SolutionNoteView solutionNoteId={3} />);
    expect(await screen.findByText(/공차를 구한다/)).toBeInTheDocument();
    expect(mocks.post).toHaveBeenCalledWith(
      '/student/solution-notes/3/explanation'
    );
    expect(
      mocks.get.mock.calls.some((c) => String(c[0]).endsWith('/explanation'))
    ).toBe(false);
  });

  it('S21-6 제출 답 칩과 두 버튼의 예고 EXP 를 서버 값으로 보인다', async () => {
    renderWithQuery(<SolutionNoteView solutionNoteId={3} />);
    expect(await screen.findByTestId('note-submitted-chip')).toHaveTextContent(
      '제출 답 ③'
    );
    expect(screen.getByTestId('note-to-blank')).toHaveTextContent('+30 EXP');
  });

  it('S21-7 거절: 예고 EXP 가 0 이면 버튼에 EXP 를 적지 않는다', async () => {
    mocks.get.mockImplementation((url: string) => {
      if (url === '/student/solution-notes/3')
        return Promise.resolve({
          ...DETAIL,
          rewardPreview: { fixExp: 0, blankExp: 0 },
        });
      if (url === '/student/solution-notes/3/explanation')
        return Promise.resolve(EXPLANATION);
      return Promise.reject(new Error(`unmocked ${url}`));
    });
    renderWithQuery(<SolutionNoteView solutionNoteId={3} />);
    expect(await screen.findByTestId('note-to-blank')).not.toHaveTextContent(
      'EXP'
    );
  });

  it('S21-3 틀린 문제에서 백지에 다시 풀기를 누르면 백지 화면으로 이동한다', async () => {
    const user = userEvent.setup();
    mocks.put.mockResolvedValue({
      reasons: ['TOOK_LONG'],
      suggestImport: false,
    });
    renderWithQuery(<SolutionNoteView solutionNoteId={3} />);
    // N13: 틀린 풀이는 막힌 이유를 하나 골라야 백지로 간다
    await user.click((await screen.findAllByTestId('stuck-chip'))[0]!);
    await waitFor(() => expect(mocks.put).toHaveBeenCalled());
    await user.click(await screen.findByTestId('note-to-blank'));
    expect(mocks.push).toHaveBeenCalledWith(
      '/dashboard/student/review/blank/501'
    );
  });

  it('T-RETRY-3 풀이노트에 다시 풀기 단추가 없다(시안과 정의서 N7 은 백지에 다시 풀기만, D-158)', async () => {
    renderWithQuery(<SolutionNoteView solutionNoteId={3} />);
    expect(await screen.findByTestId('note-to-blank')).toBeInTheDocument();
    expect(screen.queryByTestId('note-retry-solve')).not.toBeInTheDocument();
  });

  const blankCalls = () =>
    mocks.post.mock.calls.filter((c) => String(c[0]).endsWith('/blank-retry'));

  const CORRECT_NO_ROW = { ...DETAIL, isCorrect: true, wrongAnswer: null };

  it('S21-8 기록이 없는 정답(오래 걸림·해설 본 뒤·빈 풀이)도 백지에 다시 풀기를 누르면 기록을 열고 백지로 간다', async () => {
    const user = userEvent.setup();
    mocks.get.mockImplementation((url: string) => {
      if (url === '/student/solution-notes/3')
        return Promise.resolve(CORRECT_NO_ROW);
      if (url === '/student/solution-notes/3/explanation')
        return Promise.resolve(EXPLANATION);
      return Promise.reject(new Error(`unmocked ${url}`));
    });
    mocks.post.mockImplementation((url: string) =>
      url.endsWith('/explanation')
        ? Promise.resolve(EXPLANATION)
        : Promise.resolve({ wrongAnswerId: 777 })
    );
    renderWithQuery(<SolutionNoteView solutionNoteId={3} />);
    await user.click(await screen.findByTestId('note-to-blank'));
    await waitFor(() =>
      expect(mocks.push).toHaveBeenCalledWith(
        '/dashboard/student/review/blank/777'
      )
    );
    expect(mocks.post).toHaveBeenCalledWith(
      '/student/solution-notes/3/blank-retry'
    );
  });

  it('S21-9 열기가 실패하면 백지로 가지 않고 다시 누를 수 있다', async () => {
    const user = userEvent.setup();
    mocks.get.mockImplementation((url: string) => {
      if (url === '/student/solution-notes/3')
        return Promise.resolve(CORRECT_NO_ROW);
      if (url === '/student/solution-notes/3/explanation')
        return Promise.resolve(EXPLANATION);
      return Promise.reject(new Error(`unmocked ${url}`));
    });
    let n = 0;
    mocks.post.mockImplementation((url: string) => {
      if (url.endsWith('/explanation')) return Promise.resolve(EXPLANATION);
      n += 1;
      return n === 1
        ? Promise.reject(new Error('boom'))
        : Promise.resolve({ wrongAnswerId: 778 });
    });
    renderWithQuery(<SolutionNoteView solutionNoteId={3} />);
    await user.click(await screen.findByTestId('note-to-blank'));
    await waitFor(() => expect(blankCalls()).toHaveLength(1));
    expect(mocks.push).not.toHaveBeenCalled();
    await user.click(screen.getByTestId('note-to-blank'));
    await waitFor(() =>
      expect(mocks.push).toHaveBeenCalledWith(
        '/dashboard/student/review/blank/778'
      )
    );
  });

  it('S21-10 이미 기록이 있는 풀이는 서버를 부르지 않고 그 기록으로 간다', async () => {
    const user = userEvent.setup();
    mocks.get.mockImplementation((url: string) => {
      if (url === '/student/solution-notes/3')
        return Promise.resolve({ ...DETAIL, isCorrect: true });
      if (url === '/student/solution-notes/3/explanation')
        return Promise.resolve(EXPLANATION);
      return Promise.reject(new Error(`unmocked ${url}`));
    });
    renderWithQuery(<SolutionNoteView solutionNoteId={3} />);
    await user.click(await screen.findByTestId('note-to-blank'));
    expect(mocks.push).toHaveBeenCalledWith(
      '/dashboard/student/review/blank/501'
    );
    expect(blankCalls()).toHaveLength(0);
  });

  it('S21-11 기록이 없는 정답에서 연달아 두 번 눌러도 기록 열기는 한 번만 부른다', async () => {
    const user = userEvent.setup();
    mocks.get.mockImplementation((url: string) => {
      if (url === '/student/solution-notes/3')
        return Promise.resolve(CORRECT_NO_ROW);
      if (url === '/student/solution-notes/3/explanation')
        return Promise.resolve(EXPLANATION);
      return Promise.reject(new Error(`unmocked ${url}`));
    });
    mocks.post.mockImplementation((url: string) =>
      url.endsWith('/explanation')
        ? Promise.resolve(EXPLANATION)
        : new Promise((r) => setTimeout(() => r({ wrongAnswerId: 779 }), 50))
    );
    renderWithQuery(<SolutionNoteView solutionNoteId={3} />);
    const button = await screen.findByTestId('note-to-blank');
    await user.click(button);
    await user.click(button);
    await waitFor(() => expect(mocks.push).toHaveBeenCalledTimes(1));
    // 열린 뒤 화면이 넘어가기 전에 또 눌러도 다시 부르지 않는다.
    await user.click(button);
    expect(blankCalls()).toHaveLength(1);
    expect(mocks.push).toHaveBeenCalledTimes(1);
  });

  it('S21-4 N13 고치기 2단계 없이 처음부터 저장 버튼이 보인다', async () => {
    mocks.get.mockImplementation((url: string) => {
      if (url === '/student/solution-notes/3') return Promise.resolve(DETAIL);
      if (url === '/student/solution-notes/3/explanation')
        return Promise.resolve(EXPLANATION);
      if (url.endsWith('/versions/1'))
        return Promise.resolve({
          versionNo: 1,
          kind: 'SUBMITTED',
          pngUrl: null,
          strokesUrl: null,
          diffMarks: [],
        });
      return Promise.reject(new Error(`unmocked ${url}`));
    });
    renderWithQuery(<SolutionNoteView solutionNoteId={3} />);
    expect(await screen.findByTestId('note-save-fix')).toBeInTheDocument();
    expect(await screen.findByTestId('pad')).toBeInTheDocument();
  });

  it('TC-320-14 종이 풀이 사진을 고르면 고치는 중으로 바뀌어 저장 단추가 보이고 사진은 이름 칩이 아니라 사진 개체로 올라간다(시안 제출 뒤 막대 카메라)', async () => {
    const user = userEvent.setup();
    mocks.get.mockImplementation((url: string) => {
      if (url === '/student/solution-notes/3') return Promise.resolve(DETAIL);
      if (url === '/student/solution-notes/3/explanation')
        return Promise.resolve(EXPLANATION);
      if (url.endsWith('/versions/1'))
        return Promise.resolve({
          versionNo: 1,
          kind: 'SUBMITTED',
          pngUrl: null,
          strokesUrl: null,
          diffMarks: [],
        });
      return Promise.reject(new Error(`unmocked ${url}`));
    });
    uploadPhoto.mockResolvedValue({
      mediaId: 'm-1',
      ar: 0.75,
      naturalWidth: 1200,
      bytes: 1000,
      src: 'blob:paper',
    });
    renderWithQuery(<SolutionNoteView solutionNoteId={3} />);
    await attachPhoto(
      user,
      new File(['x'], 'my-paper.png', { type: 'image/png' })
    );
    await waitFor(() => expect(uploadPhoto).toHaveBeenCalledTimes(1));
    expect(uploadPhoto.mock.calls[0]?.[1]).toBe('SOLUTION_NOTE_PAPER');
    expect(screen.queryByTestId('note-paper-chip')).toBeNull();
    expect(await screen.findByTestId('note-save-fix')).toBeInTheDocument();
  });

  it('S21-5 풀이노트를 못 읽으면 "해설을 불러오지 못했어요 · 다시"와 다시 시도 버튼이 있다(T-EDG-SNT-1)', async () => {
    mocks.get.mockRejectedValue(new Error('404'));
    renderWithQuery(<SolutionNoteView solutionNoteId={3} />);
    expect(
      await screen.findByText('해설을 불러오지 못했어요 · 다시')
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: '다시 시도' })
    ).toBeInTheDocument();
  });
});

describe('해설 원문 그림 (스모크에서 발견)', () => {
  it('S12-9 마크다운 이미지는 글자 그대로가 아니라 그림으로 그린다', () => {
    renderWithQuery(
      <ExplanationText text={'먼저 보자\n![해설](/mock/4004.png)'} />
    );
    const img = screen.getByAltText('해설');
    expect(img).toHaveAttribute('src', '/mock/4004.png');
    expect(screen.queryByText(/!\[해설\]/)).not.toBeInTheDocument();
  });

  it('S12-11 거절: http(s)·사이트 경로가 아닌 그림 주소(javascript, data)는 그리지 않고 글자로 둔다', () => {
    const { container } = renderWithQuery(
      <ExplanationText
        text={'![x](javascript:alert(1)) ![y](data:text/html;base64,AAA)'}
      />
    );
    expect(container.querySelectorAll('img')).toHaveLength(0);
  });

  it('S12-10 거절: 그림이 없는 글은 그대로 글로만 나온다', () => {
    renderWithQuery(<ExplanationText text="그냥 글" />);
    expect(screen.getByText('그냥 글')).toBeInTheDocument();
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });
});

describe('S21-X 풀이노트 한 영역의 그리기 예외는 페이지 전체 오류가 되지 않는다 (QA b06295b 1번)', () => {
  it('S21-X1 풀이 그림 주소가 이상해도 풀이노트 머리·해설은 그대로 보이고 그림 자리만 안내가 뜬다', async () => {
    const BAD = {
      ...STORED_DETAIL,
      versions: [
        { ...STORED_DETAIL.versions[0], pngUrl: 'uploader/image/a.png' },
      ],
    };
    mocks.getConsent.mockResolvedValue({ granted: true });
    mocks.get.mockImplementation((url: string) =>
      url === '/student/solution-notes/3'
        ? Promise.resolve(BAD)
        : Promise.reject(new Error(`unmocked ${url}`))
    );
    mocks.post.mockResolvedValue(EXPLANATION);
    renderWithQuery(<SolutionNoteView solutionNoteId={3} />);
    expect(
      await screen.findByRole('heading', { name: '문제 풀이' })
    ).toBeInTheDocument();
  });
});

describe('1024 풀이노트 머리줄', () => {
  beforeEach(resetMocks);

  it('T-NOTE-HEAD-1 걸린 시간은 어느 폭에서도 한 줄이다', async () => {
    renderWithQuery(<SolutionNoteView solutionNoteId={3} />);
    const chip = await screen.findByTestId('note-elapsed-chip');
    expect(chip).toHaveClass('whitespace-nowrap');
    expect(chip.className).not.toMatch(/whitespace-normal|break-keep/);
  });
});
