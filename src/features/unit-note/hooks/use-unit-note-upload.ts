'use client';

import { ChangeEvent, useState } from 'react';

import { type UnitNoteLibrary, repository } from '@/entities/unit-note';
import { showBottomToast } from '@/shared/components/ui/bottom-toast';
import { PDFDocument } from 'pdf-lib';

import { markAiWait } from '../lib/ai-wait';
import { noteRewardText } from '../model/note-save-reward';
import { useAppendUnitNotePages } from './use-unit-note-query';

export type UploadRow = {
  id: string;
  file: File;
  status: 'QUEUED' | 'UPLOADING' | 'SAVED' | 'FAILED';
  mediaId?: string;
  error?: string;
};

const MAX_FILE_COUNT = 30;

const splitPdf = async (file: File): Promise<File[]> => {
  const source = await PDFDocument.load(await file.arrayBuffer());
  const baseName = file.name.replace(/\.pdf$/i, '');
  const pages: File[] = [];
  for (let pageIndex = 0; pageIndex < source.getPageCount(); pageIndex++) {
    const target = await PDFDocument.create();
    const [copied] = await target.copyPages(source, [pageIndex]);
    target.addPage(copied);
    const bytes = await target.save();
    const pageBuffer = Uint8Array.from(bytes).buffer;
    pages.push(
      new File([pageBuffer], `${baseName}-${pageIndex + 1}.pdf`, {
        type: 'application/pdf',
      })
    );
  }
  return pages;
};

const expandFiles = async (files: File[]): Promise<File[]> => {
  const expanded: File[] = [];
  for (const file of files) {
    if (file.type === 'application/pdf') {
      expanded.push(...(await splitPdf(file)));
    } else {
      expanded.push(file);
    }
  }
  return expanded.slice(0, MAX_FILE_COUNT);
};

/** 사진·PDF 를 골라 올리고 소단원 끝쪽에 꽂는다. 에디터와 내 노트 올리기 버튼이 같이 쓴다. */
export const useUnitNoteUploadRows = (
  nodeId: number,
  onSaved?: (library: UnitNoteLibrary) => void,
  onReward: (text: string) => void = (text) => showBottomToast(text)
) => {
  const [uploadRows, setUploadRows] = useState<UploadRow[]>([]);
  const appendMutation = useAppendUnitNotePages(nodeId);
  const rememberSavedPages = (library: UnitNoteLibrary) => {
    onSaved?.(library);
    // AC-52a: 올림 완료 자리에서도 받은 EXP 를 보인다.
    const rewardText = noteRewardText(library.reward);
    if (rewardText) onReward(rewardText);
  };
  const updateRow = (id: string, patch: Partial<UploadRow>) => {
    setUploadRows((rows) =>
      rows.map((row) => (row.id === id ? { ...row, ...patch } : row))
    );
  };

  const persistUploadRow = async (row: UploadRow) => {
    updateRow(row.id, { status: 'UPLOADING', error: undefined });
    try {
      const uploaded = row.mediaId
        ? { mediaId: row.mediaId }
        : await repository.uploadPageFile(row.file);
      updateRow(row.id, { mediaId: uploaded.mediaId });
      const library = await appendMutation.mutateAsync({
        pages: [{ source: 'UPLOAD', mediaId: uploaded.mediaId, cover: false }],
      });
      rememberSavedPages(library);
      updateRow(row.id, { status: 'SAVED', mediaId: uploaded.mediaId });
      markAiWait(`node:${nodeId}`);
    } catch (error) {
      updateRow(row.id, {
        status: 'FAILED',
        error: error instanceof Error ? error.message : '페이지 업로드 실패',
      });
    }
  };

  const persistUploadRows = async (rows: UploadRow[]): Promise<boolean> => {
    rows.forEach((row) =>
      updateRow(row.id, { status: 'UPLOADING', error: undefined })
    );
    const uploadedRows = await Promise.all(
      rows.map(async (row) => {
        try {
          const uploaded = await repository.uploadPageFile(row.file);
          updateRow(row.id, { mediaId: uploaded.mediaId });
          return { ...row, mediaId: uploaded.mediaId };
        } catch (error) {
          updateRow(row.id, {
            status: 'FAILED',
            error:
              error instanceof Error ? error.message : '페이지 업로드 실패',
          });
          return null;
        }
      })
    );
    const successfulRows = uploadedRows.filter(
      (row): row is UploadRow & { mediaId: string } => row !== null
    );
    if (successfulRows.length === 0) return false;

    try {
      const library = await appendMutation.mutateAsync({
        pages: successfulRows.map((row) => ({
          source: 'UPLOAD',
          mediaId: row.mediaId,
          cover: false,
        })),
      });
      rememberSavedPages(library);
      successfulRows.forEach((row) =>
        updateRow(row.id, { status: 'SAVED', mediaId: row.mediaId })
      );
      markAiWait(`node:${nodeId}`);
      return uploadedRows.every((row) => row !== null);
    } catch (error) {
      successfulRows.forEach((row) =>
        updateRow(row.id, {
          status: 'FAILED',
          mediaId: row.mediaId,
          error: error instanceof Error ? error.message : '페이지 저장 실패',
        })
      );
      return false;
    }
  };

  const handleFiles = async (event: ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(event.target.files ?? []);
    event.target.value = '';
    await addFiles(selected);
  };

  /** 이미 손에 쥔 파일(사진 찍기 창에서 찍은 사진 등)을 이 단원 끝쪽에 올려 꽂는다. */
  const addFiles = async (selected: File[]): Promise<boolean> => {
    if (selected.length === 0) return false;
    try {
      const expanded = await expandFiles(selected);
      const rows = expanded.map((file, index) => ({
        id: `${Date.now()}-${index}-${file.name}`,
        file,
        status: 'QUEUED' as const,
      }));
      setUploadRows((current) => [...current, ...rows]);
      return await persistUploadRows(rows);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'PDF 페이지 분해 실패';
      setUploadRows((current) => [
        ...current,
        {
          id: `${Date.now()}-pdf-error`,
          file: selected[0]!,
          status: 'FAILED',
          error: message,
        },
      ]);
      return false;
    }
  };

  return {
    uploadRows,
    setUploadRows,
    isAppending: appendMutation.isPending,
    persistUploadRow,
    handleFiles,
    addFiles,
  };
};
