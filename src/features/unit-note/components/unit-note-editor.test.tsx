import { renderWithProviders } from '@/tests/utils';
import { cleanup, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { UnitNoteEditor } from './unit-note-editor';

const mocks = vi.hoisted(() => ({
  append: vi.fn(),
  uploadDrawing: vi.fn(),
}));

vi.mock('@/entities/unit-note', () => ({
  repository: { uploadPageFile: vi.fn() },
}));

vi.mock('@/features/concept-note-comment', () => ({
  ConceptNoteCommentContainer: (props: Record<string, number>) => (
    <div data-testid="concept-note-comment-props">{JSON.stringify(props)}</div>
  ),
}));

vi.mock('@/shared/components/drawing', () => ({
  SolutionDrawingPad: ({
    onStrokesChange,
    resetVersion,
  }: {
    onStrokesChange: (strokes: Array<{ id: string; points: never[] }>) => void;
    resetVersion?: number;
  }) => (
    <div>
      <span data-testid="drawing-reset-version">{resetVersion}</span>
      <button
        type="button"
        onClick={() => onStrokesChange([{ id: 'stroke-1', points: [] }])}
      >
        시험 획 추가
      </button>
    </div>
  ),
  useDrawingUpload: () => ({
    isUploading: false,
    uploadDrawingAsync: mocks.uploadDrawing,
  }),
}));

vi.mock('../hooks/use-unit-note-query', () => ({
  useAppendUnitNotePages: () => ({
    isPending: false,
    mutateAsync: mocks.append,
  }),
}));

describe('S10 개념노트 원격 저장', () => {
  const libraryWithPage = (pageId: number, versionId: number) => ({
    totalPages: 1,
    nodes: [],
    detail: {
      nodeId: 12,
      pages: [
        {
          pageId,
          versionId,
          position: 1,
          source: 'PEN',
          fileName: 'note.png',
          mimeType: 'image/png',
          sizeBytes: 10,
          viewUrl: null,
          cover: false,
          hiddenByStudent: false,
          teacherId: null,
          teacherMemo: null,
          createdAt: null,
        },
      ],
      teachingLayers: [],
      relatedProblems: [],
    },
  });

  beforeEach(() => {
    vi.clearAllMocks();
    mocks.uploadDrawing.mockResolvedValue({ mediaId: 'media-1' });
  });

  afterEach(() => cleanup());

  it('S10-1 정상: 업로드한 mediaId를 단원 페이지 API에 저장하고 필기를 비운다', async () => {
    mocks.append.mockResolvedValue(libraryWithPage(91, 930050));
    const user = userEvent.setup();
    renderWithProviders(
      <UnitNoteEditor
        nodeId={12}
        displayName="지수"
        nextPageNumber={2}
      />
    );

    await user.click(screen.getByRole('button', { name: '시험 획 추가' }));
    const save = screen.getByTestId('unit-note-save-drawing');
    await user.click(save);

    await waitFor(() =>
      expect(mocks.append).toHaveBeenCalledWith({
        pages: [{ source: 'PEN', mediaId: 'media-1', cover: false }],
      })
    );
    expect(screen.getByTestId('drawing-reset-version')).toHaveTextContent('1');
    expect(
      screen.getByRole('link', { name: '91번 페이지 개념 후보 확인' })
    ).toHaveAttribute('href', '/learning/keyword-map?pageId=91');
    expect(
      screen.getByRole('link', { name: '91번 페이지에 새 판 쓰기' })
    ).toHaveAttribute(
      'href',
      '/dashboard/student/unit-notes/12/write?pageId=91'
    );
    expect(
      screen.getByRole('link', { name: '91번 첫 판 개념 후보 확인' })
    ).toHaveAttribute(
      'href',
      '/learning/keyword-map?pageId=91&versionId=930050'
    );
    expect(
      screen.getByRole('link', { name: '91번 개념노트 익명 공개' })
    ).toHaveAttribute(
      'href',
      '/community/notes/new?sourceType=UNIT_NOTE_PAGE&sourceId=91'
    );
    expect(screen.getByTestId('concept-note-comment-props')).toHaveTextContent(
      '{"pageId":91,"versionId":930050}'
    );
    await waitFor(() => expect(save).toBeDisabled());
  });

  it('S10-2 거절: 원격 저장 실패를 알리고 필기를 남겨 같은 버튼으로 재시도한다', async () => {
    mocks.append
      .mockRejectedValueOnce(new Error('서버 저장 실패'))
      .mockResolvedValueOnce(libraryWithPage(92, 930052));
    const user = userEvent.setup();
    renderWithProviders(
      <UnitNoteEditor
        nodeId={12}
        displayName="지수"
        nextPageNumber={2}
      />
    );

    await user.click(screen.getByRole('button', { name: '시험 획 추가' }));
    const save = screen.getByTestId('unit-note-save-drawing');
    await user.click(save);

    expect(await screen.findByTestId('unit-note-save-error')).toHaveTextContent(
      '페이지를 저장하지 못했어요. 필기는 그대로 남아 있어요'
    );
    expect(screen.getByTestId('drawing-reset-version')).toHaveTextContent('0');
    expect(save).toBeEnabled();

    await user.click(save);
    await waitFor(() => expect(mocks.append).toHaveBeenCalledTimes(2));
    expect(screen.getByTestId('drawing-reset-version')).toHaveTextContent('1');
    expect(
      screen.getByRole('link', { name: '92번 페이지 개념 후보 확인' })
    ).toHaveAttribute('href', '/learning/keyword-map?pageId=92');
    await waitFor(() => expect(save).toBeDisabled());
  });
});
