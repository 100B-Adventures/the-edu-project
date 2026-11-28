'use client';

import { useCallback, useState } from 'react';

import Link from 'next/link';

import { Button } from '@/shared/components/ui/button';
import { Card } from '@/shared/components/ui/card';
import { EmptyState } from '@/shared/components/ui/empty-state';
import { Input } from '@/shared/components/ui/input';
import { StatusBadge } from '@/shared/components/ui/status-badge';
import { Textarea } from '@/shared/components/ui/textarea';
import { AlertTriangle, Trophy } from 'lucide-react';

import { slice3Repository } from '../api/slice3.repository';
import { useSlice3Resource } from '../hooks/use-slice3-resource';
import { Slice3Page, Slice3Status } from './slice3-layout';

const monday = () => {
  const date = new Date();
  const day = date.getDay() || 7;
  date.setDate(date.getDate() - day + 1);
  return date.toISOString().slice(0, 10);
};

export const BestNotesPage = () => {
  const weekOf = monday();
  const load = useCallback(() => slice3Repository.bestCandidates(), []);
  const resource = useSlice3Resource(load);
  const [reason, setReason] = useState<Record<number, string>>({});
  const [enrollmentId, setEnrollmentId] = useState('');
  const [enrollmentMessage, setEnrollmentMessage] = useState('');
  const toggle = async (id: number, selected: boolean) => {
    const selectedReason = reason[id]?.trim();
    if (!selected && !selectedReason) return;
    if (selected) await slice3Repository.deleteBest(id, weekOf);
    else await slice3Repository.pickBest(id, selectedReason ?? '', weekOf);
    await resource.reload();
  };
  const confirmEnrollment = async () => {
    const id = Number(enrollmentId);
    if (!Number.isSafeInteger(id) || id <= 0) return;
    try {
      const result = await slice3Repository.confirmProgramEnrollment(id);
      setEnrollmentMessage(
        result.roomConnectionRequired
          ? '등록을 확인했어요. 코스에 교무실 연결이 필요해요.'
          : '등록을 확인하고 교무실에 학생을 연결했어요.'
      );
    } catch {
      setEnrollmentMessage('내 코스의 결제 학생인지 확인해 주세요.');
    }
  };

  return (
    <Slice3Page
      eyebrow="선생님 교무실"
      title="이번 주 베스트"
      description="내 수업 학생이 공개한 노트만 후보예요. 선정과 선물 발송은 선생님이 직접 확인합니다."
    >
      <div className="gap-content-gap flex flex-wrap items-center">
        <StatusBadge
          variant="primary"
          label="선생님 전용"
        />
        <span className="font-caption-normal text-gray-9">
          내 교무실에 연결된 학생의 공개 노트만 보여요.
        </span>
      </div>
      <Card>
        <Card.Header>
          <div>
            <Card.Title>58일 결제 학생 확인</Card.Title>
            <Card.Description>
              확인하면 연결된 교무실에 학생이 들어옵니다.
            </Card.Description>
          </div>
        </Card.Header>
        <Card.Content className="gap-content-gap flex flex-col sm:flex-row">
          <Input
            aria-label="수강 등록 번호"
            inputMode="numeric"
            value={enrollmentId}
            onChange={(event) => setEnrollmentId(event.target.value)}
            placeholder="수강 등록 번호"
          />
          <Button onClick={confirmEnrollment}>등록 확인</Button>
        </Card.Content>
        {enrollmentMessage && (
          <Card.Footer>
            <span className="font-caption-normal text-gray-9">
              {enrollmentMessage}
            </span>
          </Card.Footer>
        )}
      </Card>
      {resource.loading ? (
        <Slice3Status
          title="후보를 불러오는 중이에요"
          description="잠시만 기다려 주세요."
        />
      ) : resource.error ? (
        <EmptyState
          icon={
            <AlertTriangle
              aria-hidden
              className="size-8"
            />
          }
          title="후보를 불러오지 못했어요"
          description="선생님 권한과 교무실 연결을 확인한 뒤 다시 불러와 주세요."
          action={
            <div className="gap-content-gap flex flex-wrap justify-center">
              <Button onClick={() => void resource.reload()}>
                다시 불러오기
              </Button>
              <Button
                asChild
                variant="outlined"
              >
                <Link href="/dashboard/teacher">학생 현황으로</Link>
              </Button>
            </div>
          }
        />
      ) : resource.data?.length ? (
        <div className="gap-grid-gap grid md:grid-cols-2">
          {resource.data.map((candidate) => (
            <Card key={candidate.publicNoteId}>
              <Card.Header>
                <div>
                  <Card.Title>
                    {candidate.studentName} · {candidate.title}
                  </Card.Title>
                  <Card.Description>{candidate.preview}</Card.Description>
                </div>
              </Card.Header>
              {!candidate.selected && (
                <Textarea
                  aria-label={`${candidate.title} 선정 이유`}
                  rows={3}
                  value={reason[candidate.publicNoteId] ?? ''}
                  onChange={(event) =>
                    setReason((current) => ({
                      ...current,
                      [candidate.publicNoteId]: event.target.value,
                    }))
                  }
                />
              )}
              <Card.Footer>
                <Button
                  variant={candidate.selected ? 'outlined' : 'primary'}
                  onClick={() =>
                    void toggle(candidate.publicNoteId, candidate.selected)
                  }
                >
                  {candidate.selected ? '선정 취소' : '베스트로 선정'}
                </Button>
              </Card.Footer>
            </Card>
          ))}
        </div>
      ) : (
        <EmptyState
          icon={
            <Trophy
              aria-hidden
              className="size-8"
            />
          }
          title="이번 주 후보가 없어요"
          description="학생이 노트를 공개하면 여기에 모여요. 순위는 매기지 않고 선생님이 직접 골라요."
          action={
            <Button
              asChild
              variant="outlined"
            >
              <Link href="/dashboard/teacher">학생 현황으로</Link>
            </Button>
          }
        />
      )}
    </Slice3Page>
  );
};
