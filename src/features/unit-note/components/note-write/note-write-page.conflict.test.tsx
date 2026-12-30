import { renderWithProviders } from '@/tests/utils';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AxiosError } from 'axios';
import { describe, expect, it, vi } from 'vitest';

import { NoteWritePage } from './note-write-page';

const mocks = vi.hoisted(() => ({
  saveVersion: vi.fn(),
  versions: vi.fn(),
  saveDraft: vi.fn().mockResolvedValue(undefined),
  clearDraft: vi.fn().mockResolvedValue(undefined),
  toast: vi.fn(),
  replace: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mocks.replace, replace: mocks.replace }),
}));
vi.mock('@/shared/components/ui/bottom-toast', () => ({
  showBottomToast: mocks.toast,
  dismissBottomToast: vi.fn(),
}));
vi.mock(
  '@/features/unit-note/components/odokgong/note-view-floating',
  async (importOriginal) => ({
    ...(await importOriginal<
      typeof import('@/features/unit-note/components/odokgong/note-view-floating')
    >()),
    NoteFloatingTools: () => null,
  })
);
vi.mock('@/features/schedule/api/schedule-api', () => ({
  scheduleApi: { createActivitySession: vi.fn().mockResolvedValue(undefined) },
}));
vi.mock('@/features/unit-note/api/collaboration-api', () => ({
  collaborationApi: {
    saveVersion: mocks.saveVersion,
    versions: mocks.versions,
    photoUrls: vi.fn().mockResolvedValue({ urls: {} }),
    pins: vi.fn().mockResolvedValue([]),
  },
}));
vi.mock('@/features/unit-note/lib/note-draft-store', () => ({
  saveNoteDraft: mocks.saveDraft,
  loadNoteDraft: vi.fn().mockResolvedValue(null),
  clearNoteDraft: mocks.clearDraft,
}));
vi.mock(
  '@/features/unit-note/hooks/use-unit-note-query',
  async (importOriginal) => ({
    ...(await importOriginal<
      typeof import('@/features/unit-note/hooks/use-unit-note-query')
    >()),
    useUnitNoteDetailQuery: () => ({
      data: {
        detail: {
          pages: [{ pageId: 91 }],
          teachingLayers: [],
          relatedProblems: [],
        },
      },
    }),
  })
);
vi.mock('@/shared/components/drawing', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/shared/components/drawing')>()),
  useDrawingUpload: () => ({
    uploadDrawingAsync: vi.fn().mockResolvedValue({ mediaId: 'm-1' }),
  }),
  SolutionDrawingPad: ({
    onStrokesChange,
  }: {
    onStrokesChange: (strokes: Array<{ id: string; points: never[] }>) => void;
  }) => (
    <button
      type="button"
      onClick={() => onStrokesChange([{ id: 'stroke-1', points: [] }])}
    >
      시험 획 추가
    </button>
  ),
}));

describe('두 창에서 같은 노트를 저장할 때(노트 쓰기)', () => {
  it('409 면 화면에 남아 안내하고 초안을 남기며, 다시 저장하면 새 판 번호로 보낸다', async () => {
    const error = new AxiosError('conflict');
    error.response = {
      status: 409,
      data: { code: 'UNIT_NOTE_VERSION_CONFLICT', message: '서버 문구' },
    } as never;
    mocks.versions.mockResolvedValue([
      { id: 1, versionNo: 1, handwriting: null },
    ]);
    mocks.saveVersion
      .mockImplementationOnce(async () => {
        mocks.versions.mockResolvedValue([
          { id: 1, versionNo: 1, handwriting: null },
          { id: 2, versionNo: 2, handwriting: null },
        ]);
        throw error;
      })
      .mockResolvedValue({ id: 3, versionNo: 3 });
    const user = userEvent.setup();
    renderWithProviders(
      <NoteWritePage
        nodeId={12}
        pageId={91}
      />
    );

    await user.click(
      await screen.findByRole('button', { name: '시험 획 추가' })
    );
    await user.click(screen.getByRole('button', { name: '저장' }));

    await waitFor(() =>
      expect(mocks.toast).toHaveBeenCalledWith(
        '다른 곳에서 먼저 저장했어요. 쓴 필기는 남겨둘 테니 다시 저장해 주세요.',
        { aboveTools: true }
      )
    );
    await waitFor(() => expect(mocks.versions).toHaveBeenCalledTimes(2));
    expect(mocks.replace).not.toHaveBeenCalled();
    expect(mocks.clearDraft).not.toHaveBeenCalled();
    expect(JSON.parse(mocks.saveDraft.mock.calls[0]![1])).toMatchObject({
      strokes: [{ id: 'stroke-1' }],
    });

    await user.click(screen.getByRole('button', { name: /저장/ }));
    await waitFor(() => expect(mocks.saveVersion).toHaveBeenCalledTimes(2));
    expect(mocks.saveVersion.mock.calls.map((call) => call[4])).toEqual([1, 2]);
  });
});
