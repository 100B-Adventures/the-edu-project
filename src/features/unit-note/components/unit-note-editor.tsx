'use client';

import { useRef, useState } from 'react';

import Link from 'next/link';

import type { UnitNoteLibrary } from '@/entities/unit-note';
import { SHELL_CAPABILITIES } from '@/features/app-shell/model/shell-capabilities';
import { ConceptNoteCommentContainer } from '@/features/concept-note-comment';
import {
  SolutionDrawingPad,
  type Stroke,
  useDrawingUpload,
} from '@/shared/components/drawing';
import {
  serializeInkDocument,
  strokeLayout,
} from '@/shared/components/drawing/lib/ink-document';
import { Button } from '@/shared/components/ui';
import { showBottomToast } from '@/shared/components/ui/bottom-toast';
import { PRIVATE } from '@/shared/constants';
import { OWN_NOTICE, rejectionReason } from '@/shared/lib/is-globally-notified';
import { isMvpHShellEnabled } from '@/shared/lib/mvp-h-slice';
import {
  FileImage,
  FileText,
  Loader2,
  Paperclip,
  PenLine,
  X,
} from 'lucide-react';

import { useAppendUnitNotePages } from '../hooks/use-unit-note-query';
import { useUnitNoteUploadRows } from '../hooks/use-unit-note-upload';
import { noteRewardText } from '../model/note-save-reward';

type UnitNoteEditorProps = {
  nodeId: number;
  displayName: string;
  nextPageNumber: number;
  initialMode?: 'PEN' | 'UPLOAD';
};

export const UnitNoteEditor = ({
  nodeId,
  displayName,
  nextPageNumber,
  initialMode = 'PEN',
}: UnitNoteEditorProps) => {
  const [mode, setMode] = useState<'PEN' | 'UPLOAD'>(initialMode);
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [drawingResetVersion, setDrawingResetVersion] = useState(0);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [savedPages, setSavedPages] = useState<
    Array<{ pageId: number; versionId: number }>
  >([]);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const drawingUpload = useDrawingUpload('UNIT_NOTE_PAGE', OWN_NOTICE);
  const appendMutation = useAppendUnitNotePages(nodeId, OWN_NOTICE);
  const shellEnabled = isMvpHShellEnabled();
  const publicNotePublishingEnabled =
    shellEnabled && SHELL_CAPABILITIES.bestNotes;

  const rememberSavedPages = (library: UnitNoteLibrary) => {
    const actualNewPages = (library.detail?.pages ?? []).filter(
      (page): page is typeof page & { versionId: number } =>
        page.versionId !== null
    );

    setSavedPages(
      actualNewPages.map(({ pageId, versionId }) => ({ pageId, versionId }))
    );
  };

  const { uploadRows, setUploadRows, persistUploadRow, handleFiles } =
    useUnitNoteUploadRows(nodeId, rememberSavedPages);

  const saveDrawing = async () => {
    setSaveError(null);
    try {
      const uploaded = await drawingUpload.uploadDrawingAsync(strokes);
      const library = await appendMutation.mutateAsync({
        pages: [
          {
            source: 'PEN',
            mediaId: uploaded.mediaId,
            cover: false,
            handwriting: serializeInkDocument({
              text: '',
              strokes,
              photos: [],
              paper: strokeLayout(strokes) ?? { w: 1000, h: 280 },
            }),
          },
        ],
      });
      rememberSavedPages(library);
      const rewardText = noteRewardText(library.reward);
      if (rewardText) showBottomToast(rewardText);
      setStrokes([]);
      setDrawingResetVersion((version) => version + 1);
    } catch (error) {
      setSaveError(rejectionReason(error) ?? '페이지를 저장하지 못했어요.');
    }
  };

  return (
    <section
      className="border-gray-3 bg-gray-white rounded-xl border p-4 md:p-6"
      aria-labelledby="unit-note-editor-title"
      data-testid="unit-note-editor"
    >
      <div>
        <h2
          id="unit-note-editor-title"
          className="font-headline2-heading text-gray-12"
        >
          {displayName} · 새 페이지
        </h2>
        <p className="font-caption-normal text-gray-8 mt-1">
          저장하면 이 소단원의 {nextPageNumber}번째 페이지로 끝에 꽂혀요.
        </p>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          className={`min-h-11 cursor-pointer rounded-full border px-4 text-xs font-bold ${
            mode === 'PEN'
              ? 'border-orange-7 bg-orange-1'
              : 'border-gray-3 hover:bg-gray-1'
          }`}
          aria-pressed={mode === 'PEN'}
          onClick={() => setMode('PEN')}
          data-testid="unit-note-mode-pen"
        >
          <span className="text-gray-12 flex items-center gap-2">
            <PenLine
              size={20}
              className="text-orange-7"
            />
            펜으로 쓰기
          </span>
        </button>
        <button
          type="button"
          className={`min-h-11 cursor-pointer rounded-full border px-4 text-xs font-bold ${
            mode === 'UPLOAD'
              ? 'border-orange-7 bg-orange-1'
              : 'border-gray-3 hover:bg-gray-1'
          }`}
          aria-pressed={mode === 'UPLOAD'}
          onClick={() => setMode('UPLOAD')}
          data-testid="unit-note-mode-upload"
        >
          <span className="text-gray-12 flex items-center gap-2">
            <Paperclip
              size={20}
              className="text-orange-7"
            />
            파일 올리기
          </span>
        </button>
      </div>

      {mode === 'PEN' ? (
        <div className="mt-5">
          <SolutionDrawingPad
            key={nodeId}
            height={280}
            persistKey={`unit-note:${nodeId}`}
            resetVersion={drawingResetVersion}
            onStrokesChange={setStrokes}
          />
          <Button
            className="mt-4 w-full"
            disabled={
              strokes.length === 0 ||
              drawingUpload.isUploading ||
              appendMutation.isPending
            }
            onClick={() => void saveDrawing()}
            data-testid="unit-note-save-drawing"
          >
            {(drawingUpload.isUploading || appendMutation.isPending) && (
              <Loader2
                size={18}
                className="animate-spin"
              />
            )}
            이 페이지를 책에 꽂기
          </Button>
          {saveError && (
            <p
              className="border-red-3 bg-red-1 text-red-10 font-caption-heading mt-3 rounded-lg border px-3 py-2"
              role="alert"
              data-testid="unit-note-save-error"
            >
              {saveError} 필기는 그대로 남아 있어요. 다시 저장해 주세요.
            </p>
          )}
        </div>
      ) : (
        <div className="mt-5">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/heic,image/heif,application/pdf"
            multiple
            className="sr-only"
            onChange={(event) => void handleFiles(event)}
            data-testid="unit-note-file-input"
          />
          <button
            type="button"
            className="border-orange-4 bg-orange-1 hover:bg-orange-2 flex min-h-48 w-full cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-5 text-center"
            onClick={() => fileInputRef.current?.click()}
            data-testid="unit-note-file-picker"
          >
            <Paperclip
              size={30}
              className="text-orange-7"
            />
            <span className="font-body1-heading text-gray-12 mt-3">
              여기로 끌어다 놓거나 눌러서 고르세요
            </span>
            <span className="font-caption-normal text-gray-8 mt-2 leading-relaxed">
              굿노트·삼성노트에서 내보낸 PDF, 사진 JPG, PNG, HEIC를 여러 장 한
              번에 올릴 수 있어요. PDF는 낱장으로 나눠 저장합니다.
            </span>
          </button>

          {uploadRows.length > 0 && (
            <div
              className="mt-4 flex flex-col gap-2"
              data-testid="unit-note-upload-list"
            >
              {uploadRows.map((row) => {
                const Icon =
                  row.file.type === 'application/pdf' ? FileText : FileImage;
                return (
                  <div
                    key={row.id}
                    className="border-gray-3 flex min-h-16 items-center gap-3 rounded-lg border px-3 py-2"
                  >
                    <Icon
                      size={22}
                      className="text-gray-7 shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="font-label-heading text-gray-11 truncate">
                        {row.file.name}
                      </p>
                      <p className="font-caption-normal text-gray-7">
                        {(row.file.size / 1024 / 1024).toFixed(1)}MB ·{' '}
                        {row.status === 'QUEUED' && '대기'}
                        {row.status === 'UPLOADING' && '올리는 중'}
                        {row.status === 'SAVED' && '책장에 꽂힘'}
                        {row.status === 'FAILED' &&
                          (row.error ?? '이 장만 실패')}
                      </p>
                    </div>
                    {row.status === 'UPLOADING' && (
                      <Loader2
                        size={19}
                        className="text-orange-7 animate-spin"
                      />
                    )}
                    {row.status === 'FAILED' && (
                      <Button
                        size="xsmall"
                        variant="outlined"
                        onClick={() => void persistUploadRow(row)}
                        data-testid={`unit-note-upload-retry-${row.id}`}
                      >
                        다시 올리기
                      </Button>
                    )}
                    {row.status !== 'UPLOADING' && (
                      <button
                        type="button"
                        className="text-gray-6 hover:bg-gray-1 flex size-11 cursor-pointer items-center justify-center rounded-lg"
                        aria-label={`${row.file.name} 업로드 목록에서 제거`}
                        onClick={() =>
                          setUploadRows((rows) =>
                            rows.filter((item) => item.id !== row.id)
                          )
                        }
                      >
                        <X size={18} />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
      {savedPages.length > 0 && (
        <div
          className="border-green-3 bg-green-1 mt-4 flex flex-col gap-2 rounded-lg border px-3 py-3"
          data-testid="unit-note-keyword-map-links"
        >
          <p className="font-caption-heading text-gray-10">
            저장한 개념노트를 확인할 수 있어요.
          </p>
          {savedPages.map(({ pageId, versionId }) => (
            <div
              key={pageId}
              className="gap-inline-gap flex flex-wrap"
            >
              <Link
                className="text-orange-8 min-h-11 w-fit py-3 text-xs font-bold underline"
                href={`/learning/keyword-map?pageId=${pageId}`}
              >
                개념노트 확인
              </Link>
              {shellEnabled && (
                <Link
                  className="text-orange-8 min-h-11 w-fit py-3 text-xs font-bold underline"
                  href={PRIVATE.DASHBOARD.UNIT_NOTE_WRITE(nodeId, pageId)}
                >
                  다시 쓰기
                </Link>
              )}
              <Link
                className="text-orange-8 min-h-11 w-fit py-3 text-xs font-bold underline"
                href={`/learning/keyword-map?pageId=${pageId}&versionId=${versionId}`}
              >
                개념 후보 확인
              </Link>
              {publicNotePublishingEnabled && (
                <Link
                  className="text-orange-8 min-h-11 w-fit py-3 text-xs font-bold underline"
                  href={`/community/notes/new?sourceType=UNIT_NOTE_PAGE&sourceId=${pageId}`}
                >
                  개념노트 익명 공개
                </Link>
              )}
              <ConceptNoteCommentContainer
                pageId={pageId}
                versionId={versionId}
              />
            </div>
          ))}
        </div>
      )}
    </section>
  );
};
