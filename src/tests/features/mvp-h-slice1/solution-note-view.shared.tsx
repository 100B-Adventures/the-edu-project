import { SolutionNoteView } from '@/features/solution-note/components/solution-note-view';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';

import { renderWithQuery } from './helpers';
import { mocks } from './solution-note-view.mocks';

export const DETAIL = {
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
export const STORED_DETAIL = {
  ...DETAIL,
  versions: [{ ...DETAIL.versions[0], strokeCount: 4 }],
};

export const EXPLANATION = {
  solutionNoteId: 3,
  steps: [{ no: 1, text: '공차를 구한다', tag: '개념' }],
  cost: { points: 0 },
};

export const resetMocks = () => {
  vi.clearAllMocks();
  mocks.padBase = [];
  mocks.padForce = null;
  mocks.padControls = {};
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
};

export const openFixing = async (write = true) => {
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
export const revisions = () =>
  mocks.post.mock.calls.filter((c) => String(c[0]).endsWith('/revisions'));

export const PNG_ONLY_REF = {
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
export const REVISED = {
  versionNo: 2,
  changed: true,
  handwriting: { assetId: 1, strokesPending: false },
  reward: { granted: false, reason: 'ALREADY_REWARDED_TODAY' },
};

export const openStored = async (opts: {
  paperPhoto: string | null;
  pngUrl?: string | null;
  photos?: Array<Record<string, unknown>>;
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
    photos: opts.photos ?? [],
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

export const savePrime = () => {
  mocks.upload.mockResolvedValue(PNG_ONLY_REF);
  mocks.post.mockImplementation((url: string) =>
    url.endsWith('/explanation')
      ? Promise.resolve(EXPLANATION)
      : Promise.resolve(REVISED)
  );
};
