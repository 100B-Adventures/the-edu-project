'use client';

import { useEffect, useRef, useState } from 'react';

import { useRouter } from 'next/navigation';

import { handwritingRepository } from '@/entities/handwriting';
import { Button, Dialog, Input, showBottomToast } from '@/shared/components/ui';
import { PRIVATE } from '@/shared/constants';
import { BookOpen, Camera, CheckCheck, ListChecks, Plus } from 'lucide-react';

import { useImportProblemsMutation } from '../hooks/use-review';
import { ReviewImportList } from './review-import-list';
import { type ImportStatus, ImportStatusDialog } from './review-import-status';
import { TodaySolvedPicker } from './today-solved-picker';

/** PRD §8.0z: 교재 제목은 최대 60자(설정값). */
const TITLE_MAX = 60;
const PHOTO_LABEL = '사진으로 올린 문제';
/** PRD E-UP-5: 메모는 200자까지(서버도 같은 값으로 거절한다). */
const MEMO_MAX = 200;

type DialogKind = 'textbook' | 'today' | 'mine' | null;
type ImportDestination = 'NEW' | 'AGAIN';
type PendingImport = {
  /** 확인 창 제목에 들어가는 이름: "사진으로 올린 문제" 등 */
  label: string;
  run: () => Promise<void>;
};

const MENU_ITEM_STYLE =
  'min-h-touch-min rounded-button hover:bg-orange-1 flex w-full items-center gap-3 px-3 text-left font-body2-heading transition-colors duration-150';

type ImportOutcome = {
  created: unknown[];
  skippedDuplicates: unknown[];
  merged?: { sources: string[] }[] | null;
};

export const importResultMessage = (result: ImportOutcome) => {
  if (result.created.length > 0) {
    return `N회독에 ${result.created.length}문제를 넣었어요.`;
  }
  if (result.skippedDuplicates.length > 0) {
    // 시안 review.html:270 imp-1-up-dup: 이미 넣은 문제는 새 줄 없이 출처만 더한다(PRD AC-62g).
    const sources = result.merged?.[0]?.sources;
    return sources && sources.length > 1
      ? `이미 넣은 문제예요 · 출처에 "${sources[sources.length - 1]}"를 더했어요`
      : '이미 N회독에 있는 문제예요.';
  }
  return '넣을 문제가 없어요.';
};

/** 시안 review.html 접힘 B: 위 버튼 하나로 접고, 사진·교재·오늘 푼 문제 세 길을 연다 */
export const ReviewImportMenu = () => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [dialog, setDialog] = useState<DialogKind>(null);
  const [title, setTitle] = useState('');
  const [page, setPage] = useState('');
  const [number, setNumber] = useState('');
  const [uploading, setUploading] = useState(false);
  // 시안 review.html:263 마지막 확인 창: 사진·교재·오늘 푼 문제 어느 길로 오든 "새로 풀 문제 · 다시 풀 문제" 중 넣을 곳을 고르고 넣는다.
  const [pending, setPending] = useState<PendingImport | null>(null);
  const [destination, setDestination] = useState<ImportDestination>('NEW');
  const [memo, setMemo] = useState('');
  // 사진·교재·오늘 푼 문제의 실행 함수는 확인 창이 뜨기 전 화면에서 만들어지므로, 고른 도착 칸·메모는 누르는 순간의 값을 ref 로 읽는다.
  const landingRef = useRef<{ destination: ImportDestination; memo: string }>({
    destination: 'NEW',
    memo: '',
  });
  landingRef.current = { destination, memo };
  const landing = () => {
    const text = landingRef.current.memo.trim();
    return {
      destination: landingRef.current.destination,
      ...(text ? { memo: text } : {}),
    };
  };
  // 시안 upEdge(): 올리는 중(E-UP-2)·실패·중복(E-UP-4)은 토스트가 아니라 창으로 보인다(PRD AC-86e).
  const [status, setStatus] = useState<ImportStatus>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const importMutation = useImportProblemsMutation();
  const router = useRouter();

  // 화면을 떠났거나 상태 창을 닫은 뒤에 끝난 올리기는 창을 다시 열지도, 풀이 화면으로 끌고 가지도 않는다(결과 안내만 남는다).
  const aliveRef = useRef(true);
  const runRef = useRef(0);
  const navTimerRef = useRef<number | null>(null);
  useEffect(() => {
    aliveRef.current = true;
    return () => {
      aliveRef.current = false;
      if (navTimerRef.current !== null)
        window.clearTimeout(navTimerRef.current);
    };
  }, []);
  const beginRun = () => {
    runRef.current += 1;
    const run = runRef.current;
    return () => aliveRef.current && runRef.current === run;
  };
  const closeStatus = () => {
    runRef.current += 1;
    if (navTimerRef.current !== null) {
      window.clearTimeout(navTimerRef.current);
      navTimerRef.current = null;
    }
    setStatus(null);
  };

  const closeDialog = () => setDialog(null);

  const report = (
    result: ImportOutcome,
    label: string,
    live: () => boolean
  ) => {
    // 새 줄 없이 겹치기만 한 결과는 창으로 알린다(시안 review.html upEdge('dup'), PRD E-UP-4). 화면을 떠났으면 안내만.
    const duplicated =
      result.created.length === 0 && result.skippedDuplicates.length > 0;
    if (duplicated && live())
      setStatus({ kind: 'dup', label, message: importResultMessage(result) });
    else setStatus(null);
    // 넣기에 성공한 뒤에만 메모를 비운다(실패하면 쓴 내용이 그대로 있다고 안내한다).
    setMemo('');
    if (!duplicated || !live()) showBottomToast(importResultMessage(result));
  };

  const failWith = (
    live: () => boolean,
    label: string,
    message: string,
    retry: () => void
  ) => {
    if (live()) setStatus({ kind: 'fail', label, message, retry });
    else showBottomToast(message);
  };

  const uploadPhotos = async (files: File[]) => {
    const live = beginRun();
    setUploading(true);
    setStatus({ kind: 'load', label: PHOTO_LABEL, percent: 8 });
    try {
      let done = 0;
      const uploaded = await Promise.all(
        files.map(async (file) => {
          const result = await handwritingRepository.uploadImportPhoto(file);
          done += 1;
          if (live())
            setStatus({
              kind: 'load',
              label: PHOTO_LABEL,
              percent: Math.round(8 + (done / files.length) * 72),
            });
          return result;
        })
      );
      if (live()) setStatus({ kind: 'load', label: PHOTO_LABEL, percent: 90 });
      const result = await importMutation.mutateAsync({
        channel: 'PHOTO',
        photoMediaIds: uploaded.map((item) => item.mediaAssetId),
        photoSha256: uploaded.map((item) => item.sha256),
        ...landing(),
      });
      const goOn = live();
      report(result, PHOTO_LABEL, live);
      // 시안 review.html:265 — 사진으로 넣으면 바로 풀이 화면으로 간다(그 화면에 머물러 있을 때만).
      const first = result.created[0];
      if (first && goOn) {
        navTimerRef.current = window.setTimeout(() => {
          navTimerRef.current = null;
          if (aliveRef.current)
            router.push(
              PRIVATE.DASHBOARD.STUDENT_REVIEW_BLANK(first.wrongAnswerId)
            );
        }, 700);
      }
    } catch {
      failWith(
        live,
        PHOTO_LABEL,
        '사진을 올리지 못했어요. 고른 사진은 그대로 있어요.',
        () => void uploadPhotos(files)
      );
    } finally {
      if (aliveRef.current) setUploading(false);
    }
  };

  /** 마지막 확인 창을 연다. 도착 칸 기본값은 입구마다 다르다: 오늘 푼 문제 = 다시 풀 문제, 사진·교재 = 새로 풀 문제(PRD AC-62d). */
  const askLanding = (
    job: PendingImport,
    channel: 'PHOTO' | 'TEXTBOOK' | 'SOLVED_TODAY'
  ) => {
    setDestination(channel === 'SOLVED_TODAY' ? 'AGAIN' : 'NEW');
    setPending(job);
  };

  const handlePhotoSelected = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []).slice(0, 4);
    event.target.value = '';
    if (files.length === 0) return;
    askLanding(
      { label: '사진으로 올린 문제', run: () => uploadPhotos(files) },
      'PHOTO'
    );
  };

  const submitTextbook = async () => {
    const live = beginRun();
    const trimmedNumber = number.trim();
    try {
      const pageNumber = Number(page);
      const result = await importMutation.mutateAsync({
        channel: 'TEXTBOOK',
        textbook: {
          title: title.trim(),
          page:
            Number.isInteger(pageNumber) && pageNumber > 0 ? pageNumber : null,
          number: trimmedNumber,
        },
        ...landing(),
      });
      report(result, '교재에서 고른 문제', live);
      setTitle('');
      setPage('');
      setNumber('');
    } catch {
      failWith(
        live,
        '교재에서 고른 문제',
        '문제를 넣지 못했어요. 쓴 내용은 그대로 있어요.',
        () => void submitTextbook()
      );
    }
  };

  const handleTextbookSubmit = () => {
    if (!title.trim() || !number.trim()) return;
    closeDialog();
    askLanding(
      { label: '교재에서 고른 문제', run: submitTextbook },
      'TEXTBOOK'
    );
  };

  const runToday = async (attemptId: number) => {
    const live = beginRun();
    try {
      const result = await importMutation.mutateAsync({
        channel: 'SOLVED_TODAY',
        challengeAttemptIds: [attemptId],
        ...landing(),
      });
      report(result, '오늘 푼 문제', live);
    } catch {
      failWith(
        live,
        '오늘 푼 문제',
        '문제를 넣지 못했어요. 고른 문제는 그대로 있어요.',
        () => void runToday(attemptId)
      );
    }
  };

  const handleTodaySelected = (attemptId: number) => {
    closeDialog();
    askLanding(
      { label: '오늘 푼 문제', run: () => runToday(attemptId) },
      'SOLVED_TODAY'
    );
  };

  return (
    <div className="relative ml-auto">
      <Button
        variant="primary"
        size="small"
        className="border-gray-12 bg-gray-12 hover:bg-gray-11 active:bg-gray-10 max-tablet:px-2.5 max-tablet:gap-1 gap-1.5 whitespace-nowrap text-white active:scale-[.97]"
        aria-expanded={menuOpen}
        aria-haspopup="menu"
        isLoading={uploading}
        loadingText="올리는 중"
        onClick={() => setMenuOpen((open) => !open)}
        data-testid="review-import-open"
      >
        <Plus
          size={18}
          aria-hidden="true"
        />
        문제 올리기
      </Button>
      {menuOpen && (
        <div
          role="menu"
          // 아래로 열린 메뉴가 화면 밑 막대에 가리면 그만큼 끌어올린다.
          ref={(node) => node?.scrollIntoView?.({ block: 'nearest' })}
          className="border-line-line1 rounded-card shadow-popover absolute right-0 bottom-full z-20 mb-2 flex min-w-52 scroll-mb-28 flex-col border bg-white p-1.5 lg:top-full lg:bottom-auto lg:mt-2 lg:mb-0"
        >
          <Button
            variant="unstyled"
            role="menuitem"
            className={MENU_ITEM_STYLE}
            onClick={() => {
              setMenuOpen(false);
              fileRef.current?.click();
            }}
          >
            <Camera
              size={18}
              className="text-orange-9"
              aria-hidden="true"
            />
            사진으로
          </Button>
          <Button
            variant="unstyled"
            role="menuitem"
            className={MENU_ITEM_STYLE}
            onClick={() => {
              setMenuOpen(false);
              setDialog('textbook');
            }}
          >
            <BookOpen
              size={18}
              className="text-orange-9"
              aria-hidden="true"
            />
            교재에서
          </Button>
          <Button
            variant="unstyled"
            role="menuitem"
            className={MENU_ITEM_STYLE}
            onClick={() => {
              setMenuOpen(false);
              setDialog('today');
            }}
          >
            <CheckCheck
              size={18}
              className="text-orange-9"
              aria-hidden="true"
            />
            오늘 푼 문제
          </Button>
          <Button
            variant="unstyled"
            role="menuitem"
            className={MENU_ITEM_STYLE}
            data-testid="review-import-mine"
            onClick={() => {
              setMenuOpen(false);
              setDialog('mine');
            }}
          >
            <ListChecks
              size={18}
              className="text-orange-9"
              aria-hidden="true"
            />
            내가 넣은 문제
          </Button>
        </div>
      )}
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        aria-label="사진 고르기"
        data-testid="review-import-file"
        onChange={handlePhotoSelected}
      />

      <Dialog
        isOpen={dialog === 'textbook'}
        onOpenChange={(open) => !open && closeDialog()}
      >
        <Dialog.Content className="max-w-dialog-sm p-card-pad gap-4">
          <Dialog.Header>
            <Dialog.Title>교재에서</Dialog.Title>
            <Dialog.Description className="sr-only">
              교재 이름, 쪽, 번호를 적어 N회독에 넣어요
            </Dialog.Description>
          </Dialog.Header>
          <Dialog.Body className="gap-3">
            <Input
              aria-label="교재 이름"
              placeholder="교재 이름"
              maxLength={TITLE_MAX}
              value={title}
              onChange={(event) => setTitle(event.target.value)}
            />
            <span
              data-testid="review-import-title-count"
              className={`font-caption-normal text-right ${title.length >= TITLE_MAX ? 'text-system-warning-text' : 'text-gray-9'}`}
            >
              {title.length} / {TITLE_MAX}자
            </span>
            <Input
              aria-label="쪽"
              placeholder="쪽"
              inputMode="numeric"
              value={page}
              onChange={(event) => setPage(event.target.value)}
            />
            <Input
              aria-label="번호"
              placeholder="번호"
              value={number}
              onChange={(event) => setNumber(event.target.value)}
            />
          </Dialog.Body>
          <Dialog.Footer>
            <Dialog.Close asChild>
              <Button
                variant="outlined"
                className="flex-1"
              >
                닫기
              </Button>
            </Dialog.Close>
            <Button
              className="flex-1"
              disabled={!title.trim() || !number.trim()}
              isLoading={importMutation.isPending}
              onClick={handleTextbookSubmit}
              data-testid="review-import-textbook-submit"
            >
              N회독에 넣기
            </Button>
          </Dialog.Footer>
        </Dialog.Content>
      </Dialog>

      <Dialog
        isOpen={dialog === 'today'}
        onOpenChange={(open) => !open && closeDialog()}
      >
        <Dialog.Content className="max-w-dialog-sm p-card-pad gap-4">
          <Dialog.Header>
            <Dialog.Title>오늘 푼 문제</Dialog.Title>
            <Dialog.Description className="sr-only">
              오늘 푼 문제를 골라 N회독에 넣어요
            </Dialog.Description>
          </Dialog.Header>
          <TodaySolvedPicker
            enabled={dialog === 'today'}
            onPick={handleTodaySelected}
          />
        </Dialog.Content>
      </Dialog>

      <ImportStatusDialog
        status={status}
        onClose={closeStatus}
      />

      <Dialog
        isOpen={dialog === 'mine'}
        onOpenChange={(open) => !open && closeDialog()}
      >
        <Dialog.Content className="max-w-dialog-sm p-card-pad gap-4">
          <Dialog.Header>
            <Dialog.Title>내가 넣은 문제</Dialog.Title>
            <Dialog.Description className="sr-only">
              사진·교재·오늘 푼 문제로 N회독에 넣은 문제 목록이에요
            </Dialog.Description>
          </Dialog.Header>
          {dialog === 'mine' && (
            <ReviewImportList
              onAddBook={() => setDialog('textbook')}
              onAddPhoto={() => {
                closeDialog();
                fileRef.current?.click();
              }}
            />
          )}
        </Dialog.Content>
      </Dialog>

      <Dialog
        isOpen={pending !== null}
        onOpenChange={(open) => !open && setPending(null)}
      >
        <Dialog.Content
          className="max-w-dialog-sm p-card-pad gap-4"
          data-testid="review-import-confirm"
        >
          <Dialog.Header>
            <Dialog.Title>
              {pending?.label ?? '문제'}를 어디에 넣을까요?
            </Dialog.Title>
            <Dialog.Description className="text-text-sub1 font-body2-normal">
              넣을 곳을 고르면 바로 N회독에 반영돼요
            </Dialog.Description>
          </Dialog.Header>
          <Dialog.Body className="gap-2">
            {(
              [
                [
                  'NEW',
                  '새로 풀 문제로 넣기',
                  '아직 안 푼 문제 · 처음 풀면 1회독이 시작돼요',
                ],
                [
                  'AGAIN',
                  '다시 풀 문제로 넣기',
                  '이미 푼 문제 다시 풀 문제로 N회독에 넣어요',
                ],
              ] as const
            ).map(([value, name, hint]) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={destination === value}
                data-testid={`review-dest-${value === 'NEW' ? 'new' : 'again'}`}
                onClick={() => setDestination(value)}
                className={`min-h-touch-min rounded-card flex cursor-pointer flex-col items-start border px-4 py-3 text-left ${
                  destination === value
                    ? 'border-orange-9 bg-orange-1'
                    : 'border-line-line2 bg-white'
                }`}
              >
                <b className="font-body2-heading text-text-main">{name}</b>
                <small className="font-caption-normal text-gray-9">
                  {hint}
                </small>
              </button>
            ))}
            <label className="font-body2-heading text-text-main mt-1 flex flex-col gap-1.5">
              <span className="flex items-baseline justify-between">
                메모
                <small className="font-caption-normal text-gray-9">
                  {MEMO_MAX}자까지
                </small>
              </span>
              <textarea
                aria-label="메모"
                data-testid="review-import-memo"
                maxLength={MEMO_MAX}
                rows={3}
                value={memo}
                onChange={(event) => setMemo(event.target.value)}
                placeholder="나중에 볼 때 도움이 될 한 줄을 적어 둬요 (선택)"
                className="border-line-line2 rounded-card font-body2-normal w-full resize-none border px-3 py-2"
              />
              <small
                data-testid="review-import-memo-count"
                className="font-caption-normal text-gray-9 self-end"
              >
                {memo.length} / {MEMO_MAX}자
              </small>
            </label>
          </Dialog.Body>
          <Dialog.Footer>
            <Button
              variant="outlined"
              className="flex-1"
              data-testid="review-import-cancel"
              onClick={() => setPending(null)}
            >
              취소
            </Button>
            <Button
              className="flex-1"
              isLoading={uploading || importMutation.isPending}
              data-testid="review-import-confirm-go"
              onClick={() => {
                const job = pending;
                setPending(null);
                if (job) {
                  void job.run();
                }
              }}
            >
              넣기
            </Button>
          </Dialog.Footer>
        </Dialog.Content>
      </Dialog>
    </div>
  );
};
