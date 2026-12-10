'use client';

import { useRef, useState } from 'react';

import { EditShell } from '@/features/edit-shell/components/edit-shell';
import {
  SolutionDrawingPad,
  type Stroke,
  exportStrokesToFile,
  usePadControls,
} from '@/shared/components/drawing';
import { Button } from '@/shared/components/ui/button';
import { Card } from '@/shared/components/ui/card';
import { Input } from '@/shared/components/ui/input';

import type {
  LevelAnswerDraft,
  LevelProblem,
  LevelUploadState,
} from '../model/types';

type LevelProblemCardProps = {
  index: number;
  problem: LevelProblem;
  draft: LevelAnswerDraft;
  onAnswerChange: (answer: string) => void;
  onAnswerSave: (answer: string) => void;
  onUpload: (file: File) => Promise<number>;
};

const EMPTY_UPLOAD: LevelUploadState = { status: 'idle' };
const MAX_PNG_BYTES = 5 * 1024 * 1024;

export const LevelProblemCard = ({
  index,
  problem,
  draft,
  onAnswerChange,
  onAnswerSave,
  onUpload,
}: LevelProblemCardProps) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const lastFileRef = useRef<File | null>(null);
  const [upload, setUpload] = useState<LevelUploadState>(EMPTY_UPLOAD);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [shellOpen, setShellOpen] = useState(false);
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const controls = usePadControls();
  const [exporting, setExporting] = useState(false);
  // FDD LV6: 셸에서 직접 쓴 필기를 PNG 로 내보내 올린다(기존 업로드 경로 uploadFile → presign).
  const uploadDrawing = async () => {
    if (strokes.length === 0) return;
    setExporting(true);
    try {
      await uploadFile(
        await exportStrokesToFile(strokes, `level-${index + 1}-drawing.png`)
      );
    } catch {
      setUpload({
        status: 'failed',
        fileName: `level-${index + 1}-drawing.png`,
        message: '필기를 이미지로 만들지 못했어요. 다시 시도해 주세요.',
      });
    } finally {
      setExporting(false);
    }
  };

  const readPreview = (file: File) =>
    new Promise<string | null>((resolve) => {
      const reader = new FileReader();
      reader.addEventListener('load', () =>
        resolve(typeof reader.result === 'string' ? reader.result : null)
      );
      reader.addEventListener('error', () => resolve(null));
      reader.readAsDataURL(file);
    });

  const uploadFile = async (file: File) => {
    if (file.type !== 'image/png') {
      setUpload({
        status: 'failed',
        fileName: file.name,
        message: '필기 이미지는 PNG 파일만 올릴 수 있어요.',
      });
      return;
    }
    if (file.size > MAX_PNG_BYTES) {
      setUpload({
        status: 'failed',
        fileName: file.name,
        message: '필기 이미지는 5MB 이하만 올릴 수 있어요.',
      });
      return;
    }

    lastFileRef.current = file;
    setUpload({ status: 'uploading', fileName: file.name });
    try {
      const preview = readPreview(file);
      const mediaId = await onUpload(file);
      setPreviewUrl(await preview);
      setUpload({ status: 'saved', fileName: file.name, mediaId });
    } catch {
      setUpload({
        status: 'failed',
        fileName: file.name,
        message: '필기 이미지를 올리지 못했어요. 답안은 그대로 남아 있어요.',
      });
    }
  };

  const card = (
    <Card
      className="shell:flex overflow-hidden p-0"
      data-testid={`level-problem-${problem.problemSetId}`}
    >
      <div
        className="p-card-pad min-w-0 flex-1"
        data-testid="level-problem-answer-pane"
      >
        <Card.Header>
          <div>
            <Card.Title className="text-orange-9">문제 {index + 1}</Card.Title>
            <Card.Description>{problem.point}점</Card.Description>
          </div>
          {!shellOpen && (
            <Button
              type="button"
              data-testid="level-open-shell"
              onClick={() => setShellOpen(true)}
            >
              풀이 화면에서 풀기
            </Button>
          )}
        </Card.Header>
        <Card.Content className="gap-content-gap flex flex-col">
          {problem.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- 문제 이미지는 서버 presigned URL이라 호스트가 동적이다.
            <img
              src={problem.imageUrl}
              alt={`${index + 1}번 문제`}
              className="rounded-card border-line-normal max-h-96 w-full border object-contain"
            />
          ) : (
            <p className="font-body1-normal text-text-main whitespace-pre-wrap">
              {problem.prompt}
            </p>
          )}

          {problem.choices.length > 0 ? (
            <fieldset className="gap-content-gap grid grid-cols-2">
              <legend className="font-body2-heading text-text-main col-span-2">
                답을 골라 주세요
              </legend>
              {problem.choices.map((choice, choiceIndex) => (
                <label
                  key={`${problem.problemSetId}-${choiceIndex}`}
                  className="font-body2-normal text-text-main border-line-normal rounded-card min-h-touch-min relative flex cursor-pointer items-center gap-3 border px-4 py-3"
                >
                  <input
                    className="peer min-h-touch-min absolute inset-0 size-full cursor-pointer opacity-0"
                    type="radio"
                    name={`level-answer-${problem.problemSetId}`}
                    value={choice}
                    checked={draft.selectedAnswer === choice}
                    onChange={(event) => {
                      onAnswerChange(event.target.value);
                      onAnswerSave(event.target.value);
                    }}
                  />
                  <span
                    aria-hidden
                    className="border-gray-5 rounded-pill peer-checked:border-orange-9 peer-checked:bg-orange-9 peer-focus-visible:outline-orange-9 size-5 shrink-0 border bg-white peer-focus-visible:outline-2"
                  />
                  {choice}
                </label>
              ))}
            </fieldset>
          ) : (
            <Input
              aria-label={`${index + 1}번 답`}
              value={draft.selectedAnswer}
              onChange={(event) => onAnswerChange(event.target.value)}
              onBlur={(event) => onAnswerSave(event.target.value)}
              placeholder="답을 입력해 주세요"
            />
          )}
        </Card.Content>
      </div>

      <div
        className="bg-gray-1 border-line-normal p-card-pad gap-content-gap max-shell:flex-row max-shell:items-center shell:w-odok-rail-level shell:border-t-0 shell:border-l flex shrink-0 flex-col justify-center border-t"
        data-testid="level-problem-upload-pane"
      >
        {previewUrl && upload.status === 'saved' ? (
          // eslint-disable-next-line @next/next/no-img-element -- 업로드 직후 로컬 미리보기라 Next Image 최적화 대상이 아니다.
          <img
            src={previewUrl}
            alt={`${index + 1}번 필기 미리보기`}
            className="rounded-card border-line-normal max-shell:size-24 max-shell:shrink-0 shell:h-36 shell:w-full border object-cover"
          />
        ) : (
          <div>
            <p className="font-body2-heading text-text-main">
              필기 풀이 올리기
            </p>
            <p className="font-caption-normal text-text-sub">
              종이에 푼 과정이 보이도록 PNG로 올려 주세요.
            </p>
          </div>
        )}
        <input
          ref={inputRef}
          type="file"
          accept="image/png"
          className="sr-only"
          aria-label={`${index + 1}번 필기 PNG`}
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) void uploadFile(file);
          }}
        />
        <div className="gap-content-gap flex w-full flex-wrap items-center">
          {upload.status === 'uploading' ? (
            <Button
              type="button"
              variant="outlined"
              disabled
              className="shell:w-full"
            >
              올리는 중…
            </Button>
          ) : upload.status === 'saved' || draft.handwritingMediaId !== null ? (
            <>
              <Button
                type="button"
                variant="ghost"
                className="shell:w-full"
                onClick={() => inputRef.current?.click()}
              >
                다시 올리기
              </Button>
              <p
                role="status"
                className="font-caption-heading text-system-success"
              >
                ✓ 올림
              </p>
            </>
          ) : (
            <Button
              type="button"
              variant="outlined"
              className="shell:w-full"
              onClick={() => inputRef.current?.click()}
            >
              필기 PNG 선택
            </Button>
          )}
          {upload.status === 'saved' && upload.fileName && (
            <p
              className="font-caption-normal text-text-sub w-full"
              data-testid="level-upload-file-name"
            >
              {upload.fileName}
            </p>
          )}
        </div>
        {upload.status === 'failed' && (
          <div className="gap-content-gap flex flex-wrap items-center">
            <p
              role="alert"
              className="font-caption-heading text-system-warning"
            >
              {upload.message}
            </p>
            {lastFileRef.current && (
              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  if (lastFileRef.current) void uploadFile(lastFileRef.current);
                }}
              >
                다시 올리기
              </Button>
            )}
          </div>
        )}
      </div>
    </Card>
  );

  // FDD LV6: 주 버튼은 편집 셸을 연다. 해설·예전 풀이·참고자료 런처는 비회원이라 만들지 않는다(extraPanels 없음).
  if (!shellOpen) return card;
  return (
    <div
      data-testid="level-solve-shell"
      className="bg-gray-1 fixed inset-0 z-50 overflow-auto"
    >
      <EditShell
        rail={{ screen: 'solve' }}
        showLogo={false}
        defaultView="paper"
        titleSlot={
          <div className="gap-inline-gap flex items-center">
            <Button
              type="button"
              variant="ghost"
              aria-label="레벨 테스트로 돌아가기"
              data-testid="level-close-shell"
              onClick={() => setShellOpen(false)}
            >
              닫기
            </Button>
            <h1 className="font-headline2-heading text-text-main">
              문제 {index + 1} 풀이
            </h1>
          </div>
        }
      >
        <div className="gap-content-gap flex flex-col">
          {card}
          <div
            data-testid="level-shell-pad"
            className="gap-content-gap flex flex-col"
          >
            <SolutionDrawingPad
              controls={controls}
              onStrokesChange={setStrokes}
              persistKey={`level-solve:${problem.problemSetId}`}
              height={520}
            />
            <Button
              type="button"
              data-testid="level-export-drawing"
              disabled={strokes.length === 0 || exporting}
              isLoading={exporting}
              onClick={() => void uploadDrawing()}
            >
              쓴 풀이를 PNG로 올리기
            </Button>
          </div>
        </div>
      </EditShell>
    </div>
  );
};
