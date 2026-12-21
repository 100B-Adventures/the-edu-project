'use client';

import { useCallback, useMemo, useState } from 'react';

import Link from 'next/link';

import { useShellSub } from '@/features/app-shell/model/shell-sub';
import { Button } from '@/shared/components/ui/button';
import { EmptyState } from '@/shared/components/ui/empty-state';
import { Input } from '@/shared/components/ui/input';
import { AlertTriangle, Trophy } from 'lucide-react';

import { slice3Repository } from '../api/slice3.repository';
import {
  isForbiddenError,
  useSlice3Resource,
} from '../hooks/use-slice3-resource';
import { mondayOf } from '../model/best-week';
import type { BestCandidate } from '../model/types';
import { BestCandidateGrid } from './best/best-candidate-grid';
import { type BestKind, BestKindTabs } from './best/best-kind-tabs';
import { BestPreview } from './best/best-preview';
import { BestSendBar } from './best/best-send-bar';
import { Slice3Page, Slice3Status } from './slice3-layout';


/** 주 범위 문구(예: 11/17 ~ 11/23). weekOf 는 월요일 날짜 문자열. */
const weekRange = (weekOf: string) => {
  const start = new Date(`${weekOf}T00:00:00`);
  const end = new Date(start);
  end.setDate(start.getDate() + 6);
  const fmt = (d: Date) => `${d.getMonth() + 1}/${d.getDate()}`;
  return `${fmt(start)} ~ ${fmt(end)}`;
};

export const BestNotesPage = () => {
  const weekOf = mondayOf();
  // 시안 t.tbest: 위 막대 제목 아래에 주 범위(11/17 ~ 11/23)를 작게 보인다.
  useShellSub(weekRange(weekOf));
  const load = useCallback(() => slice3Repository.bestCandidates(), []);
  const resource = useSlice3Resource(load);
  const [reason, setReason] = useState<Record<number, string>>({});
  const [kind, setKind] = useState<BestKind>('CONCEPT');
  const [activeId, setActiveId] = useState<number | null>(null);
  const [mobileDetail, setMobileDetail] = useState(false);
  const [enrollmentId, setEnrollmentId] = useState('');
  const [enrollmentMessage, setEnrollmentMessage] = useState('');
  const [pickMessage, setPickMessage] = useState('');
  const all = useMemo(() => resource.data ?? [], [resource.data]);
  const hasKinds = all.some((candidate) => candidate.noteKind);
  const counts = {
    CONCEPT: all.filter((c) => c.noteKind === 'CONCEPT').length,
    SOLUTION: all.filter((c) => c.noteKind === 'SOLUTION').length,
  };
  const shown = hasKinds ? all.filter((c) => c.noteKind === kind) : all;
  const active =
    shown.find((c) => c.publicNoteId === activeId) ?? shown[0] ?? null;
  const toggle = async (id: number, selected: boolean) => {
    const selectedReason = reason[id]?.trim();
    if (!selected && !selectedReason) {
      // A174: 이유(AC-80o, 서버도 필수)가 비어 있으면 아무 반응이 없는 것처럼 보였다. 안내를 띄우고, 이 노트의 이유 칸이 그려진 뒤 그리로 간다.
      setPickMessage(
        '선정 이유를 한 줄 적어 주세요. 이유 칸에 적고 다시 눌러 주세요.'
      );
      window.setTimeout(
        () => document.getElementById('best-reason')?.focus(),
        0
      );
      return;
    }
    setPickMessage('');
    try {
      if (selected) await slice3Repository.deleteBest(id, weekOf);
      else await slice3Repository.pickBest(id, selectedReason ?? '', weekOf);
    } catch (caught) {
      // 시안 E-TBS-2: 방을 같이 쓰지 않는 학생의 노트는 403 으로 막히고, 이유를 한 줄로 알린다.
      setPickMessage(
        isForbiddenError(caught)
          ? '같은 방 학생의 노트만 고를 수 있어요. 담당 학생인지 확인해 주세요.'
          : '베스트로 고르지 못했어요. 잠시 뒤 다시 눌러 주세요.'
      );
      return;
    }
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
  const star = (candidate: BestCandidate) => {
    if (!candidate.selected) {
      setActiveId(candidate.publicNoteId);
      setMobileDetail(true);
    }
    void toggle(candidate.publicNoteId, candidate.selected);
  };
  const open = (id: number) => {
    setActiveId(id);
    setMobileDetail(true);
  };

  const enrollment = (
    <details
      className="border-line-line1 rounded-card p-card-pad border bg-white"
      data-testid="best-enrollment"
    >
      <summary className="font-body2-heading text-text-main cursor-pointer">
        58일 결제 학생 확인
      </summary>
      <div className="gap-content-gap mt-content-gap flex flex-col">
        <p className="font-caption-normal text-gray-9">
          확인하면 연결된 교무실에 학생이 들어옵니다.
        </p>
        <div className="gap-content-gap flex flex-col sm:flex-row">
          <Input
            aria-label="수강 등록 번호"
            inputMode="numeric"
            value={enrollmentId}
            onChange={(event) => setEnrollmentId(event.target.value)}
            placeholder="수강 등록 번호"
          />
          <Button onClick={confirmEnrollment}>등록 확인</Button>
        </div>
        {enrollmentMessage && (
          <span className="font-caption-normal text-gray-9">
            {enrollmentMessage}
          </span>
        )}
      </div>
    </details>
  );

  // 시안 t.tbest: 주 범위 글은 탭 줄 오른쪽 끝에 둔다.
  const rangeText = (
    <p
      className="font-body2-heading text-gray-9 ml-auto"
      data-testid="best-week-range"
    >
      {weekRange(weekOf)}
    </p>
  );

  const hero = (
    <header className="gap-content-gap flex flex-col">
      <h1 className="sr-only">이번 주 베스트</h1>
      {!hasKinds && rangeText}
    </header>
  );

  // 시안 t.tbest(legacy-v3.16.0.html:27494): 탭 줄은 후보 격자와 오른쪽 미리보기 두 칸 위를 가로지른다.
  const toolbar =
    all.length > 0 && !resource.error && hasKinds ? (
      <div className="gap-content-gap flex flex-wrap items-center">
        <BestKindTabs
          value={kind}
          counts={counts}
          onChange={(next) => {
            setKind(next);
            setActiveId(null);
          }}
        />
        {rangeText}
      </div>
    ) : undefined;

  const listState =
    resource.loading && !resource.data ? (
      <Slice3Status
        title="노트를 불러오는 중이에요"
        description="잠시만 기다려 주세요."
      />
    ) : resource.error ? (
      <EmptyState
        role="alert"
        icon={
          <AlertTriangle
            aria-hidden
            className="size-8"
          />
        }
        title={
          resource.forbidden
            ? '같은 방 학생의 노트만 볼 수 있어요'
            : '후보를 불러오지 못했어요'
        }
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
    ) : all.length ? (
      <BestCandidateGrid
        candidates={shown}
        activeId={active?.publicNoteId ?? null}
        className={mobileDetail ? 'tablet:grid hidden' : undefined}
        onOpen={open}
        onStar={star}
      />
    ) : (
      <EmptyState
        icon={
          <Trophy
            aria-hidden
            className="size-8"
          />
        }
        title="이번 주 후보가 아직 없어요"
        description="학생이 노트를 올리면 여기에 모여요. 순위는 매기지 않고 선생님이 직접 골라요."
        action={
          <Button
            asChild
            variant="outlined"
          >
            <Link href="/dashboard/teacher">학생 현황으로</Link>
          </Button>
        }
      />
    );

  return (
    <Slice3Page
      width="wide"
      asideRatio="best-360"
      hero={hero}
      toolbar={toolbar}
      footer={
        all.length > 0 ? (
          <BestSendBar count={all.filter((c) => c.selected).length} />
        ) : undefined
      }
      aside={
        <BestPreview
          candidate={active}
          reason={active ? (reason[active.publicNoteId] ?? '') : ''}
          onReasonChange={(value) =>
            active &&
            setReason((current) => ({
              ...current,
              [active.publicNoteId]: value,
            }))
          }
          onToggle={() =>
            active && void toggle(active.publicNoteId, active.selected)
          }
          onBack={() => setMobileDetail(false)}
          className={mobileDetail ? undefined : 'tablet:flex hidden'}
        />
      }
    >
      <section
        aria-label="후보 노트"
        className="gap-section-gap flex min-w-0 flex-col"
      >
        {pickMessage && (
          <p
            role="alert"
            data-testid="best-pick-message"
            className="font-body2-heading text-system-warning"
          >
            {pickMessage}
          </p>
        )}
        {listState}
        {enrollment}
      </section>
    </Slice3Page>
  );
};
