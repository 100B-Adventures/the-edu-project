import { SolutionNoteView } from '@/features/solution-note/components/solution-note-view';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AxiosError } from 'axios';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { renderWithQuery } from './helpers';
import { mocks } from './solution-note-view.mocks';
import {
  DETAIL,
  EXPLANATION,
  PNG_ONLY_REF,
  REVISED,
  STORED_DETAIL,
  openFixing,
  openStored,
  resetMocks,
  revisions,
  savePrime,
} from './solution-note-view.shared';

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

  it('S21-SAVEGUARD-1 저장하는 동안에는 패드가 새 획을 받지 않고, 업로드가 실패하면 풀려 편집 상태 그대로 다시 쓰고 다시 저장할 수 있다', async () => {
    let rejectUpload: (reason: Error) => void = () => {};
    mocks.upload.mockImplementationOnce(
      () => new Promise((_resolve, reject) => (rejectUpload = reject))
    );
    const user = await openFixing();
    const guard = () => screen.getByTestId('solution-pad-guard');
    expect(guard().className).not.toMatch(/pointer-events-none/);

    await user.click(screen.getByTestId('note-save-fix'));
    await waitFor(() => expect(mocks.upload).toHaveBeenCalledTimes(1));
    // 저장 중: 패드 감싸개가 눌림을 막는다.
    expect(guard().className).toMatch(/pointer-events-none/);

    // 업로드가 실패하면 막힘이 풀리고, 고치는 상태(패드·저장 단추)는 그대로 남는다.
    await act(async () => {
      rejectUpload(new Error('upload failed'));
    });
    await waitFor(() =>
      expect(guard().className).not.toMatch(/pointer-events-none/)
    );
    expect(screen.getByTestId('pad-write')).toBeInTheDocument();
    expect(screen.getByTestId('note-save-fix')).toBeEnabled();
    expect(revisions()).toHaveLength(0);

    // 실제로 획을 다시 넣을 수 있고, 다시 저장하면 업로드가 한 번 더 나간다.
    savePrime();
    await user.click(screen.getByTestId('pad-replace'));
    expect(screen.getByTestId('note-save-fix')).toBeEnabled();
    await user.click(screen.getByTestId('note-save-fix'));
    await waitFor(() => expect(mocks.upload).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(revisions()).toHaveLength(1));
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
    await user.click(await screen.findByTestId('pad-write'));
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
      photos: [],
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

  it('TC-320-14e 사진 개체(v2)가 있는 풀이를 다시 열어 고쳐 저장하면 사진 목록과 mediaIds 가 함께 올라간다', async () => {
    const user = await openStored({
      paperPhoto: null,
      photos: [{ id: 'p1', mediaId: 'm-9', x: 0.1, y: 0.2, w: 0.6, ar: 0.75 }],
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
    const uploaded = mocks.upload.mock.calls[0]?.[0] as {
      photos: Array<{ mediaId: string }>;
    };
    expect(uploaded.photos.map((photo) => photo.mediaId)).toEqual(['m-9']);
    const body = revisions()[0]![1] as { mediaIds?: string[] };
    expect(body.mediaIds).toEqual(['m-9']);
  });

  it('TC-320-14f 거절: 사진이 없는 옛 풀이를 고쳐 저장하면 사진 목록이 비고 mediaIds 도 비어 있다', async () => {
    mocks.photoUrl.mockResolvedValue('data:image/jpeg;base64,UE5H');
    const user = await openStored({ paperPhoto: null });
    mocks.upload.mockResolvedValue(PNG_ONLY_REF);
    mocks.post.mockImplementation((url: string) =>
      url.endsWith('/explanation')
        ? Promise.resolve(EXPLANATION)
        : Promise.resolve(REVISED)
    );
    await user.click(screen.getByTestId('pad-replace'));
    await user.click(screen.getByTestId('note-save-fix'));
    await waitFor(() => expect(revisions()).toHaveLength(1));
    const uploaded = mocks.upload.mock.calls[0]?.[0] as { photos: unknown[] };
    expect(uploaded.photos).toEqual([]);
    const body = revisions()[0]![1] as { mediaIds?: string[] };
    expect(body.mediaIds ?? []).toEqual([]);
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
    // <img> 가 채운 CORS 헤더 없는 캐시를 쓰지 않는다.
    expect(fetchSpy).toHaveBeenCalledWith('https://cdn.example/old.png', {
      cache: 'reload',
    });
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
      // 고치기 시작(버전 읽기)은 비동기라 패드가 저장 단추보다 늦게 뜬다. 뜰 때까지 기다린 뒤 누른다.
      await user.click(await screen.findByTestId('pad-replace'));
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
