'use client';

import { useState } from 'react';

import { PublicRedactedNoteImage } from '@/features/public-note-redaction/components/public-redacted-note-image';
import { Button } from '@/shared/components/ui/button';
import { Input } from '@/shared/components/ui/input';
import { Textarea } from '@/shared/components/ui/textarea';
import { ChevronLeft, FileText, MapPin, Star } from 'lucide-react';

import { slice3Repository } from '../../api/slice3.repository';
import type { BestCandidate } from '../../model/types';
import { useNotePhoto } from '../community/note-photo-guard';
import { BestCounts } from './best-candidate-card';

const kindLabel = (kind?: BestCandidate['noteKind']) =>
  kind === 'CONCEPT' ? '개념노트' : kind === 'SOLUTION' ? '풀이노트' : null;

/** 오른쪽 360 상세: 큰 사진·제목·베스트로 정하기/빼기·이 노트에 핀 꽂기. */
export const BestPreview = ({
  candidate,
  reason,
  onReasonChange,
  onToggle,
  onBack,
  className,
}: {
  candidate: BestCandidate | null;
  reason: string;
  onReasonChange: (value: string) => void;
  onToggle: () => void;
  onBack: () => void;
  className?: string;
}) => {
  const [pinOpen, setPinOpen] = useState(false);
  const [pinBody, setPinBody] = useState('');
  const [pinState, setPinState] = useState<'idle' | 'done' | 'failed'>('idle');
  const canPin =
    !!candidate?.sourceType &&
    typeof candidate.sourceId === 'number' &&
    candidate.sourceId > 0;
  const sendPin = async () => {
    if (!candidate?.sourceType || !candidate.sourceId || !pinBody.trim())
      return;
    try {
      await slice3Repository.addTeacherPin(
        candidate.sourceType,
        candidate.sourceId,
        candidate.sourceVersionNo ?? 1,
        pinBody.trim()
      );
      setPinBody('');
      setPinState('done');
    } catch {
      setPinState('failed');
    }
  };
  const kind = candidate ? kindLabel(candidate.noteKind) : null;
  const { photo, onLoad } = useNotePhoto(candidate?.redactedImageUrl);

  return (
    <aside
      data-testid="best-preview"
      aria-label="노트 미리보기"
      className={`border-line-line1 rounded-card p-card-pad gap-section-gap flex flex-col border bg-white ${className ?? ''}`}
    >
      {!candidate ? (
        <p className="font-body2-normal text-gray-9">
          후보를 누르면 여기에서 크게 볼 수 있어요.
        </p>
      ) : (
        <>
          <Button
            variant="ghost"
            size="compact"
            className="tablet:hidden self-start"
            onClick={onBack}
          >
            <ChevronLeft
              aria-hidden
              className="size-4"
            />
            목록
          </Button>
          <span className="bg-gray-1 rounded-card shell:max-h-[max(12rem,calc(100vh-var(--spacing-odok-best-preview-chrome)))] block aspect-[4/5] shrink-0 overflow-hidden">
            {photo ? (
              <PublicRedactedNoteImage
                redactedImageUrl={photo}
                onLoad={onLoad}
                alt={`${candidate.title} 노트`}
                className="size-full object-cover"
              />
            ) : (
              <span className="font-body2-normal text-gray-9 p-card-pad flex size-full flex-col items-center justify-center gap-2 text-center whitespace-pre-wrap">
                <FileText
                  aria-hidden
                  className="size-8"
                />
                <span className="font-body2-heading">사진 없는 노트</span>
                {candidate.preview}
              </span>
            )}
          </span>
          <div className="gap-content-gap flex flex-col">
            <b className="font-headline2-heading text-text-main">
              {candidate.title}
            </b>
            <span className="font-caption-normal text-gray-9">
              {candidate.studentName}
              {kind ? ` · ${kind}` : ''}
            </span>
            <BestCounts candidate={candidate} />
          </div>
          {!candidate.selected && (
            <Textarea
              id="best-reason"
              aria-label={`${candidate.title} 선정 이유`}
              placeholder="선정 이유를 한 줄로 적어 주세요"
              rows={3}
              value={reason}
              onChange={(event) => onReasonChange(event.target.value)}
            />
          )}
          <Button
            variant={candidate.selected ? 'outlined' : 'primary'}
            onClick={onToggle}
          >
            <Star
              aria-hidden
              className="size-5"
            />
            {candidate.selected ? '베스트에서 빼기' : '베스트로 정하기'}
          </Button>
          {canPin && (
            <>
              <Button
                variant="outlined"
                aria-expanded={pinOpen}
                onClick={() => setPinOpen((open) => !open)}
              >
                <MapPin
                  aria-hidden
                  className="size-5"
                />
                이 노트에 핀 꽂기
              </Button>
              {pinOpen && (
                <div className="gap-content-gap flex flex-col">
                  <div className="gap-inline-gap flex">
                    <Input
                      aria-label="핀 내용"
                      value={pinBody}
                      onChange={(event) => setPinBody(event.target.value)}
                      placeholder="이 쪽에 남길 핀"
                    />
                    <Button
                      disabled={!pinBody.trim()}
                      onClick={() => void sendPin()}
                    >
                      핀 달기
                    </Button>
                  </div>
                  {pinState !== 'idle' && (
                    <p
                      role="status"
                      className="font-caption-normal text-gray-9"
                    >
                      {pinState === 'done'
                        ? '핀을 달았어요. 학생이 확인하면 핀 확인 수가 올라가요.'
                        : '핀을 달지 못했어요. 내 코스 학생의 노트인지 확인해 주세요.'}
                    </p>
                  )}
                </div>
              )}
            </>
          )}
        </>
      )}
    </aside>
  );
};
