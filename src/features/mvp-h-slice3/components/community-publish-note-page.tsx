'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';

import { PublicNoteRedactionEditor } from '@/features/public-note-redaction/components/public-note-redaction-editor';
import type { PublicNoteRedactionConfirmation } from '@/features/public-note-redaction/redaction.types';
import { Button } from '@/shared/components/ui/button';
import { EmptyState } from '@/shared/components/ui/empty-state';
import axios from 'axios';
import { AlertTriangle, FileText } from 'lucide-react';

import { slice3Repository } from '../api/slice3.repository';
import type {
  PublicNotePublishInput,
  PublicNoteSourceImage,
  PublicNoteSourceType,
  PublishPublicNoteReceipt,
} from '../model/types';
import { Slice3Page, Slice3Status } from './slice3-layout';

type ErrorPayload = {
  code?: string;
  errorCode?: string;
  data?: { code?: string; errorCode?: string };
};

const publicNoteErrorCode = (error: unknown) => {
  if (!axios.isAxiosError(error)) return '';
  const payload = error.response?.data as ErrorPayload | undefined;
  return (
    payload?.errorCode ??
    payload?.code ??
    payload?.data?.errorCode ??
    payload?.data?.code ??
    ''
  );
};

export const PublishNotePage = () => {
  const router = useRouter();
  const searchParams = useSearchParams();
  const requestedSourceType = searchParams.get('sourceType');
  const requestedSourceId = Number(searchParams.get('sourceId'));
  const sourceType: PublicNoteSourceType | null =
    requestedSourceType === 'UNIT_NOTE_PAGE' ||
    requestedSourceType === 'SOLUTION_NOTE'
      ? requestedSourceType
      : null;
  const sourceId =
    Number.isSafeInteger(requestedSourceId) && requestedSourceId > 0
      ? requestedSourceId
      : null;
  const [sourceImage, setSourceImage] = useState<PublicNoteSourceImage | null>(
    null
  );
  const [loadingSource, setLoadingSource] = useState(false);
  const [sourceError, setSourceError] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState('');
  const [requiresSourceRefresh, setRequiresSourceRefresh] = useState(false);
  const [receipt, setReceipt] = useState<PublishPublicNoteReceipt | null>(null);
  const idempotencyRef = useRef<{
    fingerprint: string;
    key: string;
  } | null>(null);

  const loadSourceImage = useCallback(async () => {
    if (!sourceType || !sourceId) return;
    setLoadingSource(true);
    setSourceError(false);
    setMessage('');
    setRequiresSourceRefresh(false);
    setReceipt(null);
    try {
      const source = await slice3Repository.publicNoteSourceImage(
        sourceType,
        sourceId
      );
      if (source.sourceType !== sourceType || source.sourceId !== sourceId) {
        throw new Error('PUBLIC_NOTE_SOURCE_MISMATCH');
      }
      idempotencyRef.current = null;
      setSourceImage(source);
    } catch {
      setSourceImage(null);
      setSourceError(true);
    } finally {
      setLoadingSource(false);
    }
  }, [sourceId, sourceType]);

  useEffect(() => {
    void loadSourceImage();
  }, [loadSourceImage]);

  const publish = async (confirmation: PublicNoteRedactionConfirmation) => {
    if (!sourceImage || submitting) return;
    if (
      confirmation.sourceImageId !== sourceImage.sourceImageId ||
      confirmation.sourceWidth !== sourceImage.sourceWidth ||
      confirmation.sourceHeight !== sourceImage.sourceHeight
    ) {
      setRequiresSourceRefresh(true);
      setMessage('원본이 바뀌었어요. 최신 원본을 다시 확인해 주세요.');
      return;
    }

    const input: PublicNotePublishInput = {
      sourceType: sourceImage.sourceType,
      sourceId: sourceImage.sourceId,
      sourceVersionNo: sourceImage.sourceVersionNo,
      sourceImageId: sourceImage.sourceImageId,
      sourceWidth: sourceImage.sourceWidth,
      sourceHeight: sourceImage.sourceHeight,
      rectangles: confirmation.rectangles.map(({ x, y, width, height }) => ({
        x,
        y,
        width,
        height,
      })),
      publicConsent: true,
    };
    const fingerprint = JSON.stringify(input);
    const existing = idempotencyRef.current;
    const idempotencyKey =
      existing?.fingerprint === fingerprint
        ? existing.key
        : window.crypto.randomUUID();
    idempotencyRef.current = { fingerprint, key: idempotencyKey };

    setSubmitting(true);
    setMessage('');
    setRequiresSourceRefresh(false);
    try {
      const published = await slice3Repository.publishNote(
        input,
        idempotencyKey
      );
      if (published.status === 'PUBLISHED') {
        router.push(`/community/notes/${published.id}`);
        return;
      }
      if (published.status === 'PENDING') {
        setReceipt(published);
        return;
      }
      throw new Error('PUBLIC_NOTE_RECEIPT_INVALID');
    } catch (error) {
      const code = publicNoteErrorCode(error);
      if (
        code === 'PUBLIC_NOTE_SOURCE_CHANGED' ||
        code === 'PUBLIC_NOTE_IDEMPOTENCY_CONFLICT'
      ) {
        setRequiresSourceRefresh(true);
        setMessage('원본이 바뀌었어요. 최신 원본을 다시 확인해 주세요.');
      } else {
        setMessage(
          '가림 사본을 공개하지 못했어요. 가림 영역은 그대로 두고 다시 시도할 수 있어요.'
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Slice3Page
      eyebrow="공개 노트"
      title="가림 사본만 커뮤니티에 올려요"
      description="원본 노트는 바뀌지 않아요. 이름·학교·연락처를 가린 미리보기만 공개합니다."
    >
      {receipt?.status === 'PENDING' ? (
        <div className="gap-content-gap flex flex-col items-start">
          <Slice3Status
            title="공개 승인 접수를 기다리고 있어요"
            description={`접수 번호 ${receipt.id}. 운영 검토가 끝나면 커뮤니티에 공개됩니다.`}
          />
          <Button
            asChild
            variant="outlined"
          >
            <Link href="/community">커뮤니티로 돌아가기</Link>
          </Button>
        </div>
      ) : !sourceType || !sourceId ? (
        <EmptyState
          icon={
            <FileText
              aria-hidden
              className="size-8"
            />
          }
          title="공개할 노트를 먼저 골라 주세요"
          description="개념노트나 풀이노트에서 공개하기를 선택하면 실제 원본을 확인해 연결합니다."
        />
      ) : loadingSource ? (
        <Slice3Status
          title="원본 노트를 불러오는 중이에요"
          description="서버에서 현재 판의 PNG를 확인하고 있어요."
        />
      ) : sourceError || !sourceImage ? (
        <EmptyState
          icon={
            <AlertTriangle
              aria-hidden
              className="size-8"
            />
          }
          title="공개할 원본 PNG를 불러오지 못했어요"
          description="원본이 없거나 이 노트를 공개할 권한이 없을 수 있어요."
          action={
            <Button onClick={() => void loadSourceImage()}>
              다시 불러오기
            </Button>
          }
        />
      ) : (
        <PublicNoteRedactionEditor
          key={`${sourceImage.sourceImageId}-${sourceImage.sourceVersionNo}`}
          sourceImage={{
            sourceImageId: sourceImage.sourceImageId,
            privateSourceImageUrl: sourceImage.privateSourceImageUrl,
            alt:
              sourceImage.sourceType === 'UNIT_NOTE_PAGE'
                ? '개념노트 원본'
                : '풀이노트 원본',
          }}
          onConfirm={(confirmation) => void publish(confirmation)}
          onCancel={() => router.back()}
        />
      )}
      {submitting && (
        <Slice3Status
          title="가림 사본을 저장하는 중이에요"
          description="완료될 때까지 이 화면을 유지해 주세요."
        />
      )}
      {message && (
        <div className="gap-content-gap flex flex-col items-start">
          <p className="font-body2-heading text-system-warning">{message}</p>
          {requiresSourceRefresh && (
            <Button
              variant="outlined"
              onClick={() => void loadSourceImage()}
            >
              최신 원본 다시 확인
            </Button>
          )}
        </div>
      )}
    </Slice3Page>
  );
};
