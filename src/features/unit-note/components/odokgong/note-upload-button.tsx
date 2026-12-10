'use client';

import { useRef } from 'react';

import { useUnitNoteUploadRows } from '@/features/unit-note/hooks/use-unit-note-upload';
import { Button } from '@/shared/components/ui/button';
import { FileImage, FileText, Loader2, Upload } from 'lucide-react';

type NoteUploadButtonProps = {
  nodeId: number;
  label?: string;
};

/**
 * 내 노트 올리기 버튼. 시안 notes.html:153 (머리줄 올리기 버튼), :166 (단원 안 올리기 칸).
 * 사진·PDF 를 고르면 올려서 이 단원 끝쪽에 꽂고, 파일마다 상태를 보인다. 새 쪽은 쿼리 무효화로 화면에 나타난다.
 */
export const NoteUploadButton = ({
  nodeId,
  label = '사진·PDF 올리기',
}: NoteUploadButtonProps) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const { uploadRows, persistUploadRow, handleFiles } =
    useUnitNoteUploadRows(nodeId);
  const busy = uploadRows.some((row) => row.status === 'UPLOADING');

  return (
    <div
      className="gap-content-gap flex flex-col"
      data-testid="note-upload"
    >
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/heic,image/heif,application/pdf"
        multiple
        className="hidden"
        tabIndex={-1}
        aria-label={label}
        onChange={(event) => void handleFiles(event)}
        data-testid="note-upload-input"
      />
      <Button
        type="button"
        variant="outlined"
        className="gap-2 self-start"
        disabled={busy}
        onClick={() => inputRef.current?.click()}
        data-testid="note-upload-button"
      >
        {busy ? (
          <Loader2
            size={18}
            className="animate-spin"
            aria-hidden="true"
          />
        ) : (
          <Upload
            size={18}
            aria-hidden="true"
          />
        )}
        <span data-note-upload-label>{label}</span>
      </Button>
      {uploadRows.length > 0 && (
        <ul
          className="gap-inline-gap flex flex-col"
          aria-live="polite"
          data-testid="note-upload-list"
        >
          {uploadRows.map((row) => {
            const Icon =
              row.file.type === 'application/pdf' ? FileText : FileImage;
            return (
              <li
                key={row.id}
                className="font-caption-normal text-gray-9 flex min-h-11 items-center gap-2"
                data-status={row.status}
              >
                <Icon
                  size={18}
                  aria-hidden="true"
                />
                <span className="min-w-0 flex-1 truncate">{row.file.name}</span>
                <span>
                  {row.status === 'QUEUED' && '대기'}
                  {row.status === 'UPLOADING' && '올리는 중'}
                  {row.status === 'SAVED' && '책장에 꽂힘'}
                  {row.status === 'FAILED' && (row.error ?? '올리지 못했어요')}
                </span>
                {row.status === 'FAILED' && (
                  <Button
                    size="xsmall"
                    variant="outlined"
                    onClick={() => void persistUploadRow(row)}
                  >
                    다시 올리기
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};
