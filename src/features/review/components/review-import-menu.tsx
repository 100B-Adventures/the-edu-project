'use client';

import { useRef, useState } from 'react';

import { useRouter } from 'next/navigation';

import { handwritingRepository } from '@/entities/handwriting';
import { Button, Dialog, Input, showBottomToast } from '@/shared/components/ui';
import { PRIVATE } from '@/shared/constants';
import { BookOpen, Camera, CheckCheck, ListChecks, Plus } from 'lucide-react';

import { useImportProblemsMutation } from '../hooks/use-review';
import { ReviewImportList } from './review-import-list';
import { TodaySolvedPicker } from './today-solved-picker';

type DialogKind = 'textbook' | 'today' | 'mine' | null;
/** PRD E-UP-5: 메모는 200자까지(서버도 같은 값으로 거절한다). */
const MEMO_MAX = 200;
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
  const fileRef = useRef<HTMLInputElement>(null);
  const importMutation = useImportProblemsMutation();
  const router = useRouter();

  const closeDialog = () => setDialog(null);

  const report = (result: ImportOutcome) =>
    showBottomToast(importResultMessage(result));

  const uploadPhotos = async (files: File[]) => {
    setUploading(true);
    try {
      const uploaded = await Promise.all(
        files.map((file) => handwritingRepository.uploadImportPhoto(file))
      );
      const result = await importMutation.mutateAsync({
        channel: 'PHOTO',
        photoMediaIds: uploaded.map((item) => item.mediaAssetId),
        photoSha256: uploaded.map((item) => item.sha256),
        ...landing(),
      });
      report(result);
      // 시안 review.html:265 — 사진으로 넣으면 바로 풀이 화면으로 간다.
      const first = result.created[0];
      if (first) {
        window.setTimeout(
          () =>
            router.push(
              PRIVATE.DASHBOARD.STUDENT_REVIEW_BLANK(first.wrongAnswerId)
            ),
          700
        );
      }
    } catch {
      showBottomToast('사진을 넣지 못했어요. 다시 시도해 주세요.');
    } finally {
      setUploading(false);
    }
  };

  const handlePhotoSelected = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []).slice(0, 4);
    event.target.value = '';
    if (files.length === 0) return;
    setPending({
      label: '사진으로 올린 문제',
      run: () => uploadPhotos(files),
    });
  };

  const submitTextbook = async () => {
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
      report(result);
      setTitle('');
      setPage('');
      setNumber('');
    } catch {
      showBottomToast('교재 문제를 넣지 못했어요. 다시 시도해 주세요.');
    }
  };

  const handleTextbookSubmit = () => {
    if (!title.trim() || !number.trim()) return;
    closeDialog();
    setPending({ label: '교재에서 고른 문제', run: submitTextbook });
  };

  const handleTodaySelected = (attemptId: number) => {
    closeDialog();
    setPending({
      label: '오늘 푼 문제',
      run: async () => {
        try {
          const result = await importMutation.mutateAsync({
            channel: 'SOLVED_TODAY',
            challengeAttemptIds: [attemptId],
            ...landing(),
          });
          report(result);
        } catch {
          showBottomToast('오늘 푼 문제를 넣지 못했어요. 다시 시도해 주세요.');
        }
      },
    });
  };

  return (
    <div className="relative ml-auto">
      <Button
        variant="primary"
        size="small"
        className="border-gray-12 bg-gray-12 hover:bg-gray-11 active:bg-gray-10 gap-1.5 text-white active:scale-[.97]"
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
          className="border-line-line1 rounded-card shadow-popover absolute right-0 bottom-full z-20 mb-2 flex min-w-52 flex-col border bg-white p-1.5 lg:top-full lg:bottom-auto lg:mt-2 lg:mb-0"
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
              value={title}
              onChange={(event) => setTitle(event.target.value)}
            />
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
                  void job.run().finally(() => setMemo(''));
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
