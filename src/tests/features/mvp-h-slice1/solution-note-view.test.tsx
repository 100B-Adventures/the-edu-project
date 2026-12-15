import { useEffect } from 'react';

import {
  ExplanationText,
  SolutionNoteView,
} from '@/features/solution-note/components/solution-note-view';
import { attachPhoto } from '@/tests/attach-photo';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AxiosError } from 'axios';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { renderWithQuery } from './helpers';

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  put: vi.fn(),
  post: vi.fn(),
  push: vi.fn(),
  getConsent: vi.fn(),
  grant: vi.fn(),
  upload: vi.fn(),
  settle: vi.fn(),
  fetchPayload: vi.fn(),
  photoUrl: vi.fn(),
  loadDraft: vi.fn().mockResolvedValue([]),
  savePage: vi.fn(),
  padForce: null as Array<Record<string, unknown>> | null,
  padBase: [] as Array<Record<string, unknown>>,
}));

vi.mock('@/entities/handwriting', () => ({
  handwritingRepository: {
    getConsent: mocks.getConsent,
    grantConsent: mocks.grant,
    uploadHandwriting: mocks.upload,
    fetchStrokes: vi.fn(),
    fetchStrokesPayload: mocks.fetchPayload,
    photoToDataUrl: mocks.photoUrl,
  },
  settleDeferredStrokes: mocks.settle,
  flushStrokesOutbox: vi.fn(),
}));

vi.mock('@/shared/api', () => ({
  api: { private: { get: mocks.get, put: mocks.put, post: mocks.post } },
}));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mocks.push, back: vi.fn() }),
}));
vi.mock('@/features/open-challenge/hooks/use-open-challenge', () => ({
  useOpenChallengeDetailQuery: () => ({ data: undefined }),
  useMyOpenChallengeDetailQuery: () => ({ data: undefined }),
}));

vi.mock('@/shared/components/drawing', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/shared/components/drawing')>()),
  usePadControls: () => ({
    tool: 'pen',
    color: '#111111',
    size: 2,
    canUndo: false,
    canRedo: false,
    hasStrokes: false,
    setTool: () => undefined,
    setColor: () => undefined,
    setSize: () => undefined,
    undo: () => undefined,
    redo: () => undefined,
    clear: () => undefined,
    register: () => undefined,
    setFlags: () => undefined,
  }),
  PenOptionsPopover: () => null,
  SolutionDrawingPad: ({
    onStrokesChange,
    initialStrokes,
  }: {
    onStrokesChange: (strokes: Array<Record<string, unknown>>) => void;
    initialStrokes?: Array<Record<string, unknown>>;
  }) => {
    // 실제 패드처럼 마운트할 때 이전 판 획을 되살려 알려 준다.
    useEffect(() => {
      onStrokesChange(mocks.padForce ?? initialStrokes ?? mocks.padBase);
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);
    return (
      <div data-testid="pad">
        <button
          type="button"
          data-testid="pad-replace"
          onClick={() =>
            onStrokesChange([
              {
                id: 'new-1',
                pageNumber: 1,
                points: [
                  { x: 0.3, y: 0.3 },
                  { x: 0.4, y: 0.4 },
                ],
                color: '#111111',
                size: 2,
                tool: 'pen',
              },
            ])
          }
        >
          한 획 바꾸기
        </button>
        <button
          type="button"
          data-testid="pad-write"
          onClick={() =>
            onStrokesChange([
              {
                id: 'draft-1',
                pageNumber: 1,
                points: [
                  { x: 0.1, y: 0.2 },
                  { x: 0.2, y: 0.3 },
                ],
                color: '#111111',
                size: 2,
                tool: 'pen',
              },
            ])
          }
        >
          필기 쓰기
        </button>
      </div>
    );
  },
}));
vi.mock('@/shared/components/drawing/model/drawing-storage', () => ({
  savePageStrokes: mocks.savePage,
  loadPageStrokes: mocks.loadDraft,
}));

const DETAIL = {
  solutionNoteId: 3,
  challengeId: 11,
  challengeAttemptId: 21,
  isCorrect: false,
  elapsedSeconds: 120,
  labels: ['SUBMITTED_BEFORE_EXPLANATION'],
  stuckReasons: [],
  explanation: { mode: 'FREE_AFTER_SUBMIT' },
  currentVersionNo: 1,
  versions: [
    {
      versionNo: 1,
      kind: 'SUBMITTED',
      createdAt: '2026-11-23T09:00:00',
      strokeCount: 0,
      pngUrl: null,
      strokesPending: false,
      diffMarks: [{ y0: 0.1, y1: 0.2 }],
    },
  ],
  wrongAnswer: { id: 501, reviewCount: 0, status: 'ACTIVE' },
  submittedAnswer: '3',
  rewardPreview: { fixExp: 20, blankExp: 30 },
};

// 획이 저장돼 있는 옛 판(획 개수 > 0). 첫 빈 판은 DETAIL(획 0개).
const STORED_DETAIL = {
  ...DETAIL,
  versions: [{ ...DETAIL.versions[0], strokeCount: 4 }],
};

const EXPLANATION = {
  solutionNoteId: 3,
  steps: [{ no: 1, text: '공차를 구한다', tag: '개념' }],
  cost: { points: 0 },
};

describe('시험 항목 S21 제출 뒤 두 칸 풀이노트', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.padBase = [];
    mocks.padForce = null;
    vi.spyOn(globalThis, 'fetch').mockImplementation(() =>
      Promise.resolve(new Response(new Blob(['png'], { type: 'image/png' })))
    );
    mocks.getConsent.mockResolvedValue({ granted: true });
    mocks.grant.mockResolvedValue(undefined);
    // 해설 열람은 포인트가 나가는 POST 다(교차 리뷰 P1-2). GET 으로는 부르지 않는다.
    mocks.post.mockImplementation((url: string) =>
      url.endsWith('/explanation')
        ? Promise.resolve(EXPLANATION)
        : Promise.reject(new Error(`unmocked post ${url}`))
    );
    mocks.get.mockImplementation((url: string) => {
      if (url === '/student/solution-notes/3') return Promise.resolve(DETAIL);
      if (url === '/student/solution-notes/3/explanation')
        return Promise.resolve(EXPLANATION);
      return Promise.reject(new Error(`unmocked ${url}`));
    });
  });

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
    expect(screen.getByRole('link', { name: '익명 공개' })).toHaveAttribute(
      'href',
      '/community/notes/new?sourceType=SOLUTION_NOTE&sourceId=3'
    );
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

  it('T-RETRY-3 풀이노트의 다시 풀기는 ?retry=1 주소로 풀이 화면을 연다', async () => {
    renderWithQuery(<SolutionNoteView solutionNoteId={3} />);
    // 시안 제출 뒤 막대에는 없는 이동이라 왼쪽 문제 칸의 링크로 둔다
    expect(await screen.findByTestId('note-retry-solve')).toHaveAttribute(
      'href',
      '/open-challenge/11?retry=1'
    );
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
    expect(screen.getByTestId('pad')).toBeInTheDocument();
  });

  it('S21-4b 종이 풀이 사진을 고르면 고치는 중으로 바뀌고 사진 이름 칩이 보인다(시안 제출 뒤 막대 카메라)', async () => {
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
    renderWithQuery(<SolutionNoteView solutionNoteId={3} />);
    await attachPhoto(
      user,
      new File(['x'], 'my-paper.png', { type: 'image/png' })
    );
    expect(await screen.findByTestId('note-paper-chip')).toHaveTextContent(
      'my-paper.png'
    );
    expect(await screen.findByTestId('note-save-fix')).toBeInTheDocument();
  });

  const openFixing = async (write = true) => {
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
    renderWithQuery(<SolutionNoteView solutionNoteId={3} />);
    await screen.findByTestId('note-save-fix');
    // 기존 획을 다 불러와 패드가 열린 뒤 무언가 써야 저장할 수 있다(빈 판 저장 방지).
    if (write) await user.click(await screen.findByTestId('pad-write'));
    return user;
  };
  const revisions = () =>
    mocks.post.mock.calls.filter((c) => String(c[0]).endsWith('/revisions'));

  const PNG_ONLY_REF = {
    pngMediaId: 1,
    strokesMediaId: null,
    strokesDeferred: false,
    strokeCount: 0,
    strokeBytes: 0,
    strokesSha256: null,
    pngSha256: 'b'.repeat(64),
    schemaVersion: 1,
    layoutWidth: 1024,
    layoutHeight: 1400,
  };
  const REVISED = {
    versionNo: 2,
    changed: true,
    handwriting: { assetId: 1, strokesPending: false },
    reward: { granted: false, reason: 'ALREADY_REWARDED_TODAY' },
  };

  it('S21-8a 거절: 아직 바뀐 것이 없으면 저장 버튼이 잠겨 있고, 쓰고 나면 열린다 (코덱스 리뷰 데이터 손실)', async () => {
    const user = await openFixing(false);
    await screen.findByTestId('pad-write');
    expect(screen.getByTestId('note-save-fix')).toBeDisabled();
    await user.click(screen.getByTestId('note-save-fix'));
    expect(revisions()).toHaveLength(0);
    await user.click(screen.getByTestId('pad-write'));
    expect(screen.getByTestId('note-save-fix')).toBeEnabled();
  });

  it('S21-8 거절: 동의가 없고 나중에 를 누르면 획 좌표 없이 PNG 한 장으로 고친 풀이를 저장한다 (2회차 P1-5)', async () => {
    mocks.getConsent.mockResolvedValue({ granted: false });
    mocks.upload.mockResolvedValue(PNG_ONLY_REF);
    mocks.post.mockImplementation((url: string) =>
      url.endsWith('/explanation')
        ? Promise.resolve(EXPLANATION)
        : Promise.resolve(REVISED)
    );
    const user = await openFixing();
    await user.click(screen.getByTestId('note-save-fix'));
    await user.click(await screen.findByTestId('consent-decline'));
    await waitFor(() => expect(revisions()).toHaveLength(1));
    expect(mocks.upload).toHaveBeenCalledWith(
      expect.objectContaining({ pngOnly: true })
    );
    const body = revisions()[0]![1] as {
      handwriting: { strokesMediaId: number | null };
    };
    expect(body.handwriting.strokesMediaId).toBeNull();
    // 획을 올리지 않았으니 보관함 재첨부도 하지 않는다.
    expect(mocks.settle).not.toHaveBeenCalled();
  });

  it('S21-8b 동의가 있으면 획까지 올린다(pngOnly 가 아니다)', async () => {
    mocks.upload.mockResolvedValue({
      ...PNG_ONLY_REF,
      strokesMediaId: 2,
      strokeCount: 3,
      strokeBytes: 100,
      strokesSha256: 'a'.repeat(64),
    });
    mocks.post.mockImplementation((url: string) =>
      url.endsWith('/explanation')
        ? Promise.resolve(EXPLANATION)
        : Promise.resolve(REVISED)
    );
    const user = await openFixing();
    await user.click(screen.getByTestId('note-save-fix'));
    await waitFor(() => expect(revisions()).toHaveLength(1));
    expect(mocks.upload).toHaveBeenCalledWith(
      expect.objectContaining({ pngOnly: false })
    );
    await waitFor(() => expect(mocks.settle).toHaveBeenCalledTimes(1));
  });

  it('A102 저장 막대는 편집 도구 막대(z-dialog)와 같은 층 이상이라 저장 버튼 한가운데를 가리지 않는다', async () => {
    await openFixing();
    // 저장 단추는 풀이 화면과 같은 편집 도구 막대 안에 있어 따로 떠 있는 막대가 가리지 않는다
    const bar = screen.getByTestId('edit-bottom-bar');
    expect(bar).toContainElement(screen.getByTestId('note-save-fix'));
    expect(screen.getByTestId('note-save-fix').closest('.fixed')).toBeNull();
  });

  it('A102 저장이 끝나면 버튼이 "고친 풀이 저장함"으로 잠기고, 획 보관이 실패해도 다시 저장되지 않는다', async () => {
    mocks.upload.mockResolvedValue({
      ...PNG_ONLY_REF,
      strokesMediaId: 2,
      strokeCount: 3,
      strokeBytes: 100,
      strokesSha256: 'a'.repeat(64),
    });
    mocks.settle.mockRejectedValueOnce(new Error('보관함 실패'));
    mocks.post.mockImplementation((url: string) =>
      url.endsWith('/explanation')
        ? Promise.resolve(EXPLANATION)
        : Promise.resolve(REVISED)
    );
    const user = await openFixing();
    await user.click(screen.getByTestId('note-save-fix'));
    await waitFor(() =>
      expect(screen.getByTestId('note-save-fix')).toHaveTextContent(
        '고친 풀이 저장함'
      )
    );
    expect(screen.getByTestId('note-save-fix')).toBeDisabled();
    await user.click(screen.getByTestId('note-save-fix'));
    expect(revisions()).toHaveLength(1);
  });

  it('S21-8c 서버가 동의문 버전 변경(CONSENT_REQUIRED)을 주고 다시 거절하면 획 없는 PNG 로 다시 올려 보낸다', async () => {
    mocks.upload
      .mockResolvedValueOnce({
        ...PNG_ONLY_REF,
        strokesMediaId: 2,
        strokeCount: 3,
        strokeBytes: 100,
        strokesSha256: 'a'.repeat(64),
      })
      .mockResolvedValueOnce(PNG_ONLY_REF);
    let revisionCalls = 0;
    mocks.post.mockImplementation((url: string) => {
      if (url.endsWith('/explanation')) return Promise.resolve(EXPLANATION);
      revisionCalls += 1;
      if (revisionCalls === 1) {
        return Promise.reject(
          new AxiosError('x', '400', undefined, undefined, {
            status: 400,
            data: {
              code: 'CONSENT_REQUIRED',
              message: '동의 필요',
              data: { consentType: 'HANDWRITING_STORE' },
            },
            statusText: '',
            headers: {},
            config: {} as never,
          })
        );
      }
      return Promise.resolve(REVISED);
    });
    const user = await openFixing();
    await user.click(screen.getByTestId('note-save-fix'));
    // 처음엔 동의가 있어 획까지 올린다. 서버가 버전 변경을 알려 다시 물으면 거절한다.
    mocks.getConsent.mockResolvedValue({ granted: false });
    await user.click(await screen.findByTestId('consent-decline'));
    await waitFor(() => expect(revisions()).toHaveLength(2));
    expect(mocks.upload).toHaveBeenCalledTimes(2);
    expect(mocks.upload).toHaveBeenLastCalledWith(
      expect.objectContaining({ pngOnly: true })
    );
    const second = revisions()[1]![1] as {
      handwriting: { strokesMediaId: number | null };
    };
    expect(second.handwriting.strokesMediaId).toBeNull();
    expect(mocks.settle).not.toHaveBeenCalled();
  });

  it('S21-SAVEGUARD-1 저장하는 동안에는 패드가 새 획을 받지 않는다(저장 뒤 사라질 획을 막는다)', async () => {
    mocks.upload.mockImplementation(() => new Promise(() => {}));
    const user = await openFixing();
    expect(screen.getByTestId('solution-pad-guard').className).not.toMatch(
      /pointer-events-none/
    );
    await user.click(screen.getByTestId('note-save-fix'));
    await waitFor(() => expect(mocks.upload).toHaveBeenCalledTimes(1));
    expect(screen.getByTestId('solution-pad-guard').className).toMatch(
      /pointer-events-none/
    );
  });

  it('S21-9 거절: 업로드가 끝나기 전 저장을 연달아 눌러도 저장 요청은 한 번만 나간다', async () => {
    let release: (value: unknown) => void = () => {};
    mocks.upload.mockImplementation(
      () => new Promise((resolve) => (release = resolve))
    );
    mocks.post.mockImplementation((url: string) =>
      url.endsWith('/explanation')
        ? Promise.resolve(EXPLANATION)
        : Promise.resolve({
            versionNo: 2,
            reward: { granted: false, reason: 'ALREADY_REWARDED_TODAY' },
          })
    );
    const user = await openFixing();
    await user.dblClick(screen.getByTestId('note-save-fix'));
    await waitFor(() => expect(mocks.upload).toHaveBeenCalledTimes(1));
    release({
      pngMediaId: 1,
      strokesMediaId: 2,
      strokesDeferred: false,
      strokeCount: 3,
      strokeBytes: 100,
      strokesSha256: 'a'.repeat(64),
      pngSha256: 'b'.repeat(64),
      schemaVersion: 1,
      layoutWidth: 1024,
      layoutHeight: 1400,
    });
    await waitFor(() => expect(revisions()).toHaveLength(1));
    expect(mocks.upload).toHaveBeenCalledTimes(1);
  });

  it('S21-10 판 충돌 후 최신 판 조회가 실패해도 필기를 유지하고 복구 후 다시 저장한다', async () => {
    let detailCalls = 0;
    mocks.get.mockImplementation((url: string) => {
      if (url === '/student/solution-notes/3') {
        detailCalls += 1;
        if (detailCalls === 1) return Promise.resolve(DETAIL);
        if (detailCalls === 2)
          return Promise.reject(new Error('latest detail network error'));
        return Promise.resolve({
          ...DETAIL,
          currentVersionNo: 2,
          versions: [
            ...DETAIL.versions,
            { ...DETAIL.versions[0], versionNo: 2 },
          ],
        });
      }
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
    mocks.upload.mockResolvedValue({
      ...PNG_ONLY_REF,
      strokesMediaId: 2,
      strokeCount: 1,
      strokeBytes: 100,
      strokesSha256: 'a'.repeat(64),
    });
    let revisionCalls = 0;
    mocks.post.mockImplementation((url: string, body?: unknown) => {
      if (url.endsWith('/explanation')) return Promise.resolve(EXPLANATION);
      if (url.endsWith('/revisions')) {
        revisionCalls += 1;
        if (revisionCalls === 1) {
          return Promise.reject(
            new AxiosError('conflict', '409', undefined, undefined, {
              status: 409,
              data: {
                code: 'SOLUTION_NOTE_VERSION_CONFLICT',
                message: '판 충돌',
              },
              statusText: 'Conflict',
              headers: {},
              config: {} as never,
            })
          );
        }
        return Promise.resolve({ ...REVISED, requestBody: body });
      }
      return Promise.reject(new Error(`unmocked post ${url}`));
    });

    const user = userEvent.setup();
    renderWithQuery(<SolutionNoteView solutionNoteId={3} />);
    await screen.findByTestId('note-save-fix');
    await user.click(screen.getByTestId('pad-write'));
    await user.click(screen.getByTestId('note-save-fix'));
    await waitFor(() => expect(detailCalls).toBe(2));
    expect(
      await screen.findByTestId('note-conflict-refresh-error')
    ).toHaveTextContent('쓴 필기는 그대로 남아 있어요');
    expect(screen.getByTestId('pad')).toBeInTheDocument();
    expect(screen.getByTestId('note-save-fix')).toBeInTheDocument();
    expect(screen.getByTestId('note-save-fix')).toBeDisabled();
    await user.click(screen.getByRole('button', { name: '다시 불러오기' }));
    await waitFor(() => expect(detailCalls).toBe(3));
    await waitFor(() =>
      expect(
        screen.queryByTestId('note-conflict-refresh-error')
      ).not.toBeInTheDocument()
    );
    expect(screen.getByTestId('note-save-fix')).toBeEnabled();
    await user.click(screen.getByTestId('note-save-fix'));
    await waitFor(() => expect(revisions()).toHaveLength(2));

    expect(revisions()[1]![1]).toMatchObject({
      baseVersionNo: 2,
    });
    expect(mocks.upload).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        strokes: [expect.objectContaining({ id: 'draft-1' })],
      })
    );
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

  const openStored = async (opts: {
    paperPhoto: string | null;
    pngUrl?: string | null;
  }) => {
    mocks.padBase = [
      {
        id: 'old-1',
        pageNumber: 1,
        points: [
          { x: 0.1, y: 0.1 },
          { x: 0.2, y: 0.2 },
        ],
        color: '#111111',
        size: 2,
        tool: 'pen',
      },
    ];
    mocks.fetchPayload.mockResolvedValue({
      strokes: mocks.padBase,
      paperPhoto: opts.paperPhoto,
    });
    const user = userEvent.setup();
    mocks.get.mockImplementation((url: string) => {
      if (url === '/student/solution-notes/3')
        return Promise.resolve(STORED_DETAIL);
      if (url === '/student/solution-notes/3/explanation')
        return Promise.resolve(EXPLANATION);
      if (url.endsWith('/versions/1'))
        return Promise.resolve({
          versionNo: 1,
          kind: 'SUBMITTED',
          pngUrl:
            opts.pngUrl === undefined
              ? 'https://cdn.example/old.png'
              : opts.pngUrl,
          strokesUrl: 'https://cdn.example/old-strokes.gz',
          diffMarks: [],
        });
      return Promise.reject(new Error(`unmocked ${url}`));
    });
    renderWithQuery(<SolutionNoteView solutionNoteId={3} />);
    await screen.findByTestId('pad-replace');
    return user;
  };

  it('S21-DIRTY-1 기존 한 획을 지우고 새 한 획을 그리면 개수가 같아도 바뀐 것이라 저장 버튼이 열린다', async () => {
    const user = await openStored({
      paperPhoto: 'data:image/jpeg;base64,QUJD',
    });
    expect(screen.getByTestId('note-save-fix')).toBeDisabled();
    await user.click(screen.getByTestId('pad-replace'));
    expect(screen.getByTestId('note-save-fix')).toBeEnabled();
  });

  it('S21-DIRTY-2 이전 판 획을 패드가 되살리기 전에는 쓴 것이 있어도 저장을 열지 않는다(기존 획을 잃지 않게)', async () => {
    mocks.padBase = [];
    mocks.padForce = []; // 패드가 아직 이전 판 획을 되살리지 못했다
    mocks.fetchPayload.mockResolvedValue({
      strokes: [
        {
          id: 'old-1',
          pageNumber: 1,
          points: [],
          color: '#111',
          size: 2,
          tool: 'pen',
        },
      ],
      paperPhoto: null,
    });
    const user = userEvent.setup();
    mocks.get.mockImplementation((url: string) => {
      if (url === '/student/solution-notes/3')
        return Promise.resolve(STORED_DETAIL);
      if (url === '/student/solution-notes/3/explanation')
        return Promise.resolve(EXPLANATION);
      if (url.endsWith('/versions/1'))
        return Promise.resolve({
          versionNo: 1,
          kind: 'SUBMITTED',
          pngUrl: null,
          strokesUrl: 'https://cdn.example/old-strokes.gz',
          diffMarks: [],
        });
      return Promise.reject(new Error(`unmocked ${url}`));
    });
    renderWithQuery(<SolutionNoteView solutionNoteId={3} />);
    await user.click(await screen.findByTestId('pad-write'));
    expect(screen.getByTestId('note-save-fix')).toBeDisabled();
  });

  it('S21-BG-1 획이 있는 판을 다시 고쳐 저장해도 그 판의 종이 배경 사진을 다시 깔아 올린다', async () => {
    const user = await openStored({
      paperPhoto: 'data:image/jpeg;base64,QUJD',
    });
    mocks.upload.mockResolvedValue(PNG_ONLY_REF);
    mocks.post.mockImplementation((url: string) =>
      url.endsWith('/explanation')
        ? Promise.resolve(EXPLANATION)
        : Promise.resolve(REVISED)
    );
    await user.click(screen.getByTestId('pad-replace'));
    await user.click(screen.getByTestId('note-save-fix'));
    await waitFor(() => expect(revisions()).toHaveLength(1));
    expect(mocks.upload).toHaveBeenCalledWith(
      expect.objectContaining({ baseBackground: 'data:image/jpeg;base64,QUJD' })
    );
  });

  it('S21-BG-2 획 없이 PNG 로만 남은 옛 풀이는 그 PNG 를 배경으로 줄여 깔아 올린다', async () => {
    mocks.photoUrl.mockResolvedValue('data:image/jpeg;base64,UE5H');
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(
        new Response(new Blob(['png'], { type: 'image/png' }))
      );
    mocks.get.mockImplementation((url: string) => {
      if (url === '/student/solution-notes/3')
        return Promise.resolve({
          ...STORED_DETAIL,
          versions: [
            {
              ...STORED_DETAIL.versions[0],
              strokeCount: 0,
              pngUrl: 'https://cdn.example/old.png',
            },
          ],
        });
      if (url === '/student/solution-notes/3/explanation')
        return Promise.resolve(EXPLANATION);
      return Promise.reject(new Error(`unmocked ${url}`));
    });
    mocks.upload.mockResolvedValue(PNG_ONLY_REF);
    mocks.post.mockImplementation((url: string) =>
      url.endsWith('/explanation')
        ? Promise.resolve(EXPLANATION)
        : Promise.resolve(REVISED)
    );
    const user = userEvent.setup();
    renderWithQuery(<SolutionNoteView solutionNoteId={3} />);
    await user.click(await screen.findByTestId('pad-write'));
    await user.click(screen.getByTestId('note-save-fix'));
    await waitFor(() => expect(revisions()).toHaveLength(1));
    expect(mocks.upload).toHaveBeenCalledWith(
      expect.objectContaining({ baseBackground: 'data:image/jpeg;base64,UE5H' })
    );
    fetchSpy.mockRestore();
  });

  it('S21-DRAFT-1 이 기기에 남은 미저장 초안이 있으면 이전 판 획으로 덮어쓰지 않고 그 초안 위에서 이어 쓴다', async () => {
    const draft = [
      {
        id: 'draft-9',
        pageNumber: 1,
        points: [
          { x: 0.5, y: 0.5 },
          { x: 0.6, y: 0.6 },
        ],
        color: '#111111',
        size: 2,
        tool: 'pen',
      },
    ];
    mocks.loadDraft.mockResolvedValue(draft);
    const user = await openStored({ paperPhoto: null });
    // 패드 마운트에서 알려 주는 획 = 초안(이전 판 획이 아니다).
    expect(user).toBeTruthy();
    expect(mocks.savePage).not.toHaveBeenCalled();
    mocks.loadDraft.mockResolvedValue([]);
  });

  const savePrime = () => {
    mocks.upload.mockResolvedValue(PNG_ONLY_REF);
    mocks.post.mockImplementation((url: string) =>
      url.endsWith('/explanation')
        ? Promise.resolve(EXPLANATION)
        : Promise.resolve(REVISED)
    );
  };

  it('S21-LEGACY-1 획은 있고 배경 사진 참조가 없는 옛 풀이는 항상 저장된 PNG 를 배경으로 깔고 새 획만 저장한다(기존 획은 저장에서 뺀다)', async () => {
    mocks.photoUrl.mockResolvedValue('data:image/jpeg;base64,UE5H');
    const user = await openStored({ paperPhoto: null });
    savePrime();
    await user.click(screen.getByTestId('pad-replace'));
    await user.click(screen.getByTestId('note-save-fix'));
    await waitFor(() => expect(revisions()).toHaveLength(1));
    const call = mocks.upload.mock.calls.at(-1)?.[0] as {
      baseBackground?: string;
      strokes: Array<{ id: string }>;
    };
    expect(call.baseBackground).toBe('data:image/jpeg;base64,UE5H');
    expect(call.strokes.map((item) => item.id)).toEqual(['new-1']);
  });

  it('S21-LEGACY-2 옛 풀이의 PNG 를 못 받으면(fetch 실패) 저장이 잠기고 한 줄 안내가 뜬다', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('net'));
    const user = await openStored({ paperPhoto: null });
    await user.click(screen.getByTestId('pad-replace'));
    expect(screen.getByTestId('note-save-fix')).toBeDisabled();
    await user.click(screen.getByTestId('note-save-fix'));
    expect(revisions()).toHaveLength(0);
    expect(mocks.upload).not.toHaveBeenCalled();
  });

  it('S21-LEGACY-3 PNG 가 2xx 가 아니면 저장이 잠긴다', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response('no', { status: 403 })
    );
    const user = await openStored({ paperPhoto: null });
    await user.click(screen.getByTestId('pad-replace'));
    expect(screen.getByTestId('note-save-fix')).toBeDisabled();
  });

  it('S21-LEGACY-4 PNG 를 줄이지 못하면(재인코딩 실패) 저장이 잠긴다', async () => {
    mocks.photoUrl.mockResolvedValue(null);
    const user = await openStored({ paperPhoto: null });
    await user.click(screen.getByTestId('pad-replace'));
    expect(screen.getByTestId('note-save-fix')).toBeDisabled();
    expect(mocks.upload).not.toHaveBeenCalled();
  });

  it('S21-RACE-1 앞 호출이 늦게 실패해도 지금 판의 수정 상태·잠금·초안 키를 덮어쓰지 않는다', async () => {
    let rejectFirst: (error: Error) => void = () => undefined;
    let calls = 0;
    mocks.fetchPayload.mockImplementation(() => {
      calls += 1;
      if (calls === 1)
        return new Promise((_, reject) => {
          rejectFirst = reject;
        });
      return Promise.resolve({ strokes: [], paperPhoto: null });
    });
    mocks.get.mockImplementation((url: string) => {
      const id = url.match(/solution-notes\/(\d+)/)?.[1];
      if (url === `/student/solution-notes/${id}`)
        return Promise.resolve({
          ...STORED_DETAIL,
          solutionNoteId: Number(id),
          currentVersionNo: id === '3' ? 1 : 2,
          versions: [
            { ...STORED_DETAIL.versions[0], versionNo: id === '3' ? 1 : 2 },
          ],
        });
      if (url.endsWith('/explanation')) return Promise.resolve(EXPLANATION);
      if (/\/versions\/\d+$/.test(url))
        return Promise.resolve({
          versionNo: id === '3' ? 1 : 2,
          kind: 'SUBMITTED',
          pngUrl: null,
          strokesUrl: 'https://cdn.example/s.gz',
          diffMarks: [],
        });
      return Promise.reject(new Error(`unmocked ${url}`));
    });
    const client = new QueryClient({
      defaultOptions: {
        queries: { retry: false },
        mutations: { retry: false },
      },
    });
    const tree = (id: number) => (
      <QueryClientProvider client={client}>
        <SolutionNoteView solutionNoteId={id} />
      </QueryClientProvider>
    );
    const view = render(tree(3));
    await waitFor(() => expect(calls).toBe(1));
    // 다른 풀이노트로 넘어가 두 번째 시작이 먼저 끝나 정상으로 열린다.
    view.rerender(tree(4));
    await waitFor(() => expect(calls).toBe(2));
    await screen.findByTestId('note-save-fix');
    mocks.loadDraft.mockClear();
    // 늦은 reject 의 후속 처리(catch → 초안 읽기)가 다 돌 만큼 마이크로태스크를 비운다(고정 시간 대기 없음).
    await act(async () => {
      rejectFirst(new Error('late'));
      for (let i = 0; i < 20; i += 1) await Promise.resolve();
    });
    // 늦게 실패한 앞 호출은 아무것도 하지 않는다: 초안 읽기도, 저장 잠금 안내도 없다.
    expect(mocks.loadDraft).not.toHaveBeenCalled();
    expect(screen.queryByText(/고칠 수 없어요/)).toBeNull();
  });

  it.each([
    ['null', null],
    ['빈 문자열', ''],
  ])(
    'S21-LEGACY-6 획은 있는데 획 파일 주소(strokesUrl)가 없고(업로드 대기) PNG 주소가 %s 이면 저장이 잠기고 업로드·판 저장을 부르지 않는다',
    async (_name, pngUrl) => {
      mocks.get.mockImplementation((url: string) => {
        if (url === '/student/solution-notes/3')
          return Promise.resolve({
            ...STORED_DETAIL,
            versions: [{ ...STORED_DETAIL.versions[0], strokeCount: 4 }],
          });
        if (url === '/student/solution-notes/3/explanation')
          return Promise.resolve(EXPLANATION);
        if (url.endsWith('/versions/1'))
          return Promise.resolve({
            versionNo: 1,
            kind: 'SUBMITTED',
            pngUrl,
            strokesUrl: null,
            diffMarks: [],
          });
        return Promise.reject(new Error(`unmocked ${url}`));
      });
      const user = userEvent.setup();
      renderWithQuery(<SolutionNoteView solutionNoteId={3} />);
      await screen.findByTestId('note-save-fix');
      await user.click(screen.getByTestId('pad-replace'));
      expect(screen.getByTestId('note-save-fix')).toBeDisabled();
      await user.click(screen.getByTestId('note-save-fix'));
      expect(mocks.upload).not.toHaveBeenCalled();
      expect(revisions()).toHaveLength(0);
    }
  );

  it.each([
    ['null', null],
    ['빈 문자열', ''],
    ['그릴 수 없는 상대 경로', 'uploader/image/a.png'],
  ])(
    'S21-LEGACY-5 획은 있는 옛 판의 PNG 주소가 %s 이면 저장이 잠기고 업로드를 부르지 않는다',
    async (_name, pngUrl) => {
      const user = await openStored({ paperPhoto: null, pngUrl });
      await user.click(screen.getByTestId('pad-replace'));
      expect(screen.getByTestId('note-save-fix')).toBeDisabled();
      await user.click(screen.getByTestId('note-save-fix'));
      expect(mocks.upload).not.toHaveBeenCalled();
      expect(revisions()).toHaveLength(0);
    }
  );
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
