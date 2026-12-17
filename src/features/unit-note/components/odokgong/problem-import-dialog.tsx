'use client';

import { useRef, useState } from 'react';

import { useRouter } from 'next/navigation';

import { handwritingRepository } from '@/entities/handwriting';
import { reviewKeys, reviewRepository } from '@/entities/wrong-answer';
import { useTodayTasksQuery } from '@/features/app-shell/hooks/use-shell-queries';
import { useOpenChallengeListQuery } from '@/features/open-challenge/hooks/use-open-challenge';
import { useImportProblemsMutation } from '@/features/review/hooks/use-review';
import { Button, Dialog, showBottomToast } from '@/shared/components/ui';
import { PRIVATE, PUBLIC } from '@/shared/constants';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CalendarDays,
  Camera,
  GraduationCap,
  ImageIcon,
  Search,
  X,
} from 'lucide-react';

import { importSourcesApi } from '../../api/import-sources-api';

export type ImportSource = 'teacher' | 'p58' | 'site' | 'mine';

/** 시안 notes.html:172-175 출처 4칸(2×2, ≤600 한 줄). 기본 선택은 오독공 문제. */
const SOURCES: Array<{
  key: ImportSource;
  label: string;
  hint: string;
  Icon: typeof Camera;
}> = [
  {
    key: 'teacher',
    label: '선생님이 준 문제',
    hint: '수업 숙제·추천',
    Icon: GraduationCap,
  },
  { key: 'p58', label: '58일 문제', hint: '오늘의 실전', Icon: CalendarDays },
  { key: 'site', label: '오독공 문제', hint: '내 기록 맞춤', Icon: Search },
  { key: 'mine', label: '내 문제', hint: '사진·오답', Icon: Camera },
];

type ProblemRow = {
  key: string;
  title: string;
  desc: string;
  challengeId: number | null;
};

/** 시안 notes.html:176 토스트 문구. */
export const IMPORT_TAKEN_TOAST = '풀이를 시작해요. 다 풀면 N회독에 들어가요';

/**
 * 문제 가져오기 창(시안 notes.html:77·171-177, 열기 :153·:166·:183). 출처 4칸(2x2) → 아래 문제 줄
 * (썸네일 + 제목 + 회색 설명 + '풀고 N회독에 추가'). 누르면 창이 닫히고 토스트가 뜬다.
 * 선생님 문제는 GET /api/student/import-sources?kind=TEACHER(NB-12), 오독공 문제는 기존 공개 목록,
 * 58일 문제는 오늘 할 일(N12)의 유형 연습 문제, 내 문제는 사진 올리기(PHOTO)다. 비어 있는 출처는 그리지 않는다(AC-85b).
 */
export const ProblemImportDialog = ({
  isOpen,
  onClose,
}: {
  isOpen: boolean;
  onClose: () => void;
}) => {
  const [picked, setPicked] = useState<ImportSource>('site');
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const importMutation = useImportProblemsMutation();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [taking, setTaking] = useState(false);
  const community = useOpenChallengeListQuery({});
  const teacher = useQuery({
    queryKey: ['unit-note', 'import-sources', 'TEACHER'],
    queryFn: () => importSourcesApi.teacherProblems(),
    enabled: isOpen,
    retry: 1,
  });

  const teacherRows: ProblemRow[] = (teacher.data ?? []).map((item) => ({
    key: `t-${item.problemId}`,
    title: item.title || '제목 없는 문제',
    desc: '선생님이 올린 수업 문제',
    challengeId: item.challengeId,
  }));
  const siteRows: ProblemRow[] = (community.data ?? [])
    .slice(0, 8)
    .map((item) => ({
      key: `s-${item.id}`,
      title: item.title,
      desc: `${item.participantCount}명이 고민 중`,
      challengeId: Number(item.id),
    }));
  // 58일 문제 = 오늘 할 일 줄의 유형 연습(grid)에서 아직 안 푼 문제(시안 notes.html:171 '58일 문제 · 오늘의 실전', AC-85b).
  // 오늘 할 일에 58일 문제가 없으면(58일을 안 하는 학생 포함) 이 출처는 그리지 않는다.
  const todayTasks = useTodayTasksQuery({ enabled: isOpen });
  const dayNo = todayTasks.data?.dayNo;
  const p58Rows: ProblemRow[] = (todayTasks.data?.items ?? []).flatMap((item) =>
    (item.grid ?? [])
      .filter((cell) => cell.challengeId !== null && !cell.done)
      .map((cell) => ({
        key: `p-${item.id}-${cell.no}`,
        title: `${item.title} ${cell.no}번`,
        desc: dayNo ? `58일 ${dayNo}일차 · 오늘의 실전` : '58일 · 오늘의 실전',
        challengeId: cell.challengeId,
      }))
  );
  const rowsOf: Record<ImportSource, ProblemRow[]> = {
    teacher: teacherRows,
    p58: p58Rows,
    site: siteRows,
    mine: [],
  };
  // AC-85b: 비었다고 확인된 출처는 그리지 않는다(58일 문제는 오늘 할 일에 안 푼 문제가 있을 때만). 내 문제는 사진 올리기라 늘 있다.
  const visible = SOURCES.filter(({ key }) => {
    if (key === 'mine') return true;
    if (key === 'p58') return p58Rows.length > 0;
    if (key === 'teacher')
      return !(teacher.isSuccess && teacherRows.length === 0);
    return !(community.isSuccess && siteRows.length === 0);
  });
  const source = visible.some((item) => item.key === picked)
    ? picked
    : (visible[0]?.key ?? 'mine');

  /**
   * '풀고 N회독에 추가': 시안 notes.html:176 의 창 닫힘·토스트에 더해, PRD AC-62b 대로 '풀기 시작' 순간 그 문제를
   * N회독 새로 풀 문제로 서버에 등록한 뒤에만 성공으로 알리고 풀이판으로 간다. 등록에 실패하면 창을 그대로 두고 다시 누르게 한다.
   */
  const take = async (row: ProblemRow) => {
    if (taking) return;
    if (row.challengeId !== null) {
      setTaking(true);
      try {
        await reviewRepository.startNew(row.challengeId);
      } catch {
        showBottomToast('N회독에 넣지 못했어요. 다시 눌러 주세요.');
        return;
      } finally {
        setTaking(false);
      }
      void queryClient.invalidateQueries({ queryKey: reviewKeys.all });
    }
    onClose();
    showBottomToast(IMPORT_TAKEN_TOAST);
    // PRD AC-85b·FR-62: 풀이를 시작하면 그 문제의 풀이판으로 간다.
    if (row.challengeId !== null) {
      router.push(PUBLIC.OPEN_CHALLENGE.DETAIL(row.challengeId));
    }
  };

  const handlePhotos = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []).slice(0, 4);
    event.target.value = '';
    if (files.length === 0) return;
    setUploading(true);
    try {
      const uploaded = await Promise.all(
        files.map((file) => handwritingRepository.uploadImportPhoto(file))
      );
      const result = await importMutation.mutateAsync({
        channel: 'PHOTO',
        photoMediaIds: uploaded.map((item) => item.mediaAssetId),
        photoSha256: uploaded.map((item) => item.sha256),
      });
      showBottomToast(
        result.created.length > 0
          ? `풀이노트에 ${result.created.length}문제를 넣었어요.`
          : '이미 가져온 문제예요.'
      );
      onClose();
      // A121 시안 notes.html:176 — 가져온 뒤 바로 풀이로 이어진다.
      const first = result.created[0];
      if (first) {
        router.push(
          PRIVATE.DASHBOARD.STUDENT_REVIEW_BLANK(first.wrongAnswerId)
        );
      }
    } catch {
      showBottomToast('사진을 넣지 못했어요. 다시 시도해 주세요.');
    } finally {
      setUploading(false);
    }
  };

  const rows = rowsOf[source];

  return (
    <Dialog
      isOpen={isOpen}
      onOpenChange={(open) => !open && onClose()}
    >
      <Dialog.Content
        className="max-w-[min(32.5rem,94vw)]! gap-4 p-6"
        data-testid="problem-import-dialog"
      >
        <Dialog.Header className="flex-row items-center">
          <Dialog.Title className="flex-1">문제 가져오기</Dialog.Title>
          <Dialog.Close asChild>
            <Button
              variant="ghost"
              size="icon"
              aria-label="닫기"
              data-testid="problem-import-close"
            >
              <X
                size={20}
                aria-hidden="true"
              />
            </Button>
          </Dialog.Close>
          <Dialog.Description className="sr-only">
            출처를 골라 풀이를 시작해요
          </Dialog.Description>
        </Dialog.Header>
        <Dialog.Body className="gap-3">
          <div
            className="tablet:grid-cols-2 grid grid-cols-1 gap-2.5"
            role="group"
            aria-label="출처"
          >
            {visible.map(({ key, label, hint, Icon }) => (
              <Button
                key={key}
                variant="unstyled"
                size="none"
                aria-pressed={source === key}
                onClick={() => setPicked(key)}
                data-testid={`problem-import-src-${key}`}
                className={`rounded-card grid grid-cols-[32px_1fr] items-center gap-x-2.5 border p-3.5 text-left transition-[transform,opacity] duration-100 active:translate-y-px active:opacity-90 ${
                  source === key
                    ? 'border-orange-9 bg-orange-1'
                    : 'border-line-line1 bg-white'
                }`}
              >
                <Icon
                  size={26}
                  aria-hidden="true"
                  className="text-orange-9 row-span-2"
                />
                <b className="text-odok-row-title font-extrabold">{label}</b>
                <small className="text-gray-9 text-sm font-bold">{hint}</small>
              </Button>
            ))}
          </div>
          {source === 'mine' ? (
            <div className="flex flex-col gap-2">
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                multiple
                className="sr-only"
                tabIndex={-1}
                aria-label="사진 고르기"
                data-testid="problem-import-file"
                onChange={(event) => void handlePhotos(event)}
              />
              <Button
                variant="outlined"
                isLoading={uploading}
                loadingText="올리는 중"
                onClick={() => fileRef.current?.click()}
                data-testid="problem-import-pick"
              >
                <Camera
                  size={18}
                  aria-hidden="true"
                />
                사진 찍기 · 앨범에서 고르기
              </Button>
            </div>
          ) : (
            <ul
              className="flex max-h-72 flex-col gap-2 overflow-auto"
              data-testid="problem-import-list"
            >
              {rows.map((row) => (
                <li
                  key={row.key}
                  className="border-line-line1 rounded-card tablet:grid-cols-[6.875rem_minmax(0,1fr)_auto] grid grid-cols-[5rem_minmax(0,1fr)] items-center gap-3 border p-2"
                >
                  <span
                    aria-hidden="true"
                    className="bg-gray-1 text-gray-9 tablet:w-27.5 grid h-18 w-20 shrink-0 place-items-center rounded-lg"
                  >
                    <ImageIcon size={24} />
                  </span>
                  <span className="min-w-0">
                    <b className="block truncate font-extrabold">{row.title}</b>
                    <small className="text-gray-9 text-sm font-bold">
                      {row.desc}
                    </small>
                  </span>
                  <Button
                    size="small"
                    variant="outlined"
                    className="tablet:col-span-1 col-span-2"
                    onClick={() => void take(row)}
                    disabled={taking}
                    data-testid="problem-import-take"
                  >
                    풀고 N회독에 추가
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </Dialog.Body>
      </Dialog.Content>
    </Dialog>
  );
};
