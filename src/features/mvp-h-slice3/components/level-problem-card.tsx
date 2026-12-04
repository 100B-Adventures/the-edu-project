'use client';

import { useRef, useState } from 'react';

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
      const mediaId = await onUpload(file);
      setUpload({ status: 'saved', fileName: file.name, mediaId });
    } catch {
      setUpload({
        status: 'failed',
        fileName: file.name,
        message: '필기 이미지를 올리지 못했어요. 답안은 그대로 남아 있어요.',
      });
    }
  };

  return (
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
        </Card.Header>
        <Card.Content className="gap-content-gap flex flex-col">
          <p className="font-body1-normal text-text-main whitespace-pre-wrap">
            {problem.prompt}
          </p>
          {problem.imageUrl && (
            // eslint-disable-next-line @next/next/no-img-element -- 문제 이미지는 서버 presigned URL이라 호스트가 동적이다.
            <img
              src={problem.imageUrl}
              alt={`${index + 1}번 문제 그림`}
              className="rounded-card border-line-normal max-h-96 w-full border object-contain"
            />
          )}

          {problem.choices.length > 0 ? (
            <fieldset className="gap-content-gap grid grid-cols-2">
              <legend className="font-body2-heading text-text-main col-span-2">
                답을 골라 주세요
              </legend>
              {problem.choices.map((choice, choiceIndex) => (
                <label
                  key={`${problem.problemSetId}-${choiceIndex}`}
                  className="font-body2-normal text-text-main border-line-normal rounded-card min-h-touch-min flex cursor-pointer items-center gap-3 border px-4 py-3"
                >
                  <input
                    type="radio"
                    name={`level-answer-${problem.problemSetId}`}
                    value={choice}
                    checked={draft.selectedAnswer === choice}
                    onChange={(event) => {
                      onAnswerChange(event.target.value);
                      onAnswerSave(event.target.value);
                    }}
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
        className="bg-gray-1 border-line-normal p-card-pad gap-content-gap shell:w-odok-rail-level shell:border-t-0 shell:border-l flex shrink-0 flex-col justify-center border-t"
        data-testid="level-problem-upload-pane"
      >
        <div>
          <p className="font-body2-heading text-text-main">필기 풀이 올리기</p>
          <p className="font-caption-normal text-text-sub">
            종이에 푼 과정이 보이도록 PNG로 올려 주세요.
          </p>
        </div>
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
        <div className="gap-content-gap flex flex-wrap items-center">
          <Button
            type="button"
            variant="outlined"
            disabled={upload.status === 'uploading'}
            className="shell:w-full"
            onClick={() => inputRef.current?.click()}
          >
            {upload.status === 'uploading' ? '올리는 중…' : '필기 PNG 선택'}
          </Button>
          {upload.status === 'saved' && (
            <p
              role="status"
              className="font-caption-heading text-system-success"
            >
              {upload.fileName} 저장됨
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
        {draft.handwritingMediaId !== null && upload.status === 'idle' && (
          <p
            role="status"
            className="font-caption-heading text-system-success"
          >
            저장된 필기를 이어서 사용해요.
          </p>
        )}
      </div>
    </Card>
  );
};
