'use client';

import { Button } from '@/shared/components/ui';

/** 저장하지 않고 나갔던 초안이 이 기기에 있을 때의 이어 쓰기 안내(시안 E-NWR-5). 저장본을 다 읽은 뒤에만 이어 쓴다. */
export const DraftResumeNotice = ({
  restoring,
  failed,
  ready,
  onDiscard,
  onResume,
  stale = false,
}: {
  /** 초안보다 새 저장본이 서버에 있다. */
  stale?: boolean;
  restoring: boolean;
  /** 사진을 되살리지 못한 초안. 지우지 않고 다시 시도할 수 있게 둔다. */
  failed: boolean;
  ready: boolean;
  onDiscard: () => void;
  onResume: () => void;
}) => (
  <section
    role="status"
    aria-label="저장하지 않은 내용"
    data-testid="note-draft-resume"
    className="border-orange-9 bg-orange-1 rounded-card p-card-pad gap-content-gap flex flex-col border"
  >
    <p className="font-body1-heading text-text-main">
      저장하지 않은 내용이 있어요
    </p>
    <p className="font-body2-normal text-gray-9">
      {failed
        ? '초안 사진을 되살리지 못했어요. 다시 시도하거나 지워 주세요.'
        : stale
          ? '이 기기의 초안보다 새로 저장한 노트가 있어요. 이어 쓰면 저장한 노트 대신 초안이 열려요. 저장한 노트를 보려면 지워 주세요.'
          : '지난번에 쓰다 만 노트가 이 기기에 남아 있어요. 이어 쓰거나 지운 뒤에 새로 쓸 수 있어요.'}
    </p>
    <div className="gap-inline-gap flex">
      <Button
        variant="outlined"
        disabled={restoring}
        onClick={onDiscard}
      >
        지우기
      </Button>
      <Button
        disabled={restoring || !ready}
        isLoading={restoring}
        onClick={onResume}
      >
        {failed ? '다시 시도' : '이어 쓰기'}
      </Button>
    </div>
  </section>
);

/** 저장본을 읽지 못했을 때 종이 자리에 서는 안내. */
export const LoadFailedNotice = ({
  retrying,
  onRetry,
}: {
  retrying: boolean;
  onRetry: () => void;
}) => (
  <div
    role="alert"
    data-testid="note-write-load-failed"
    className="gap-content-gap p-card-pad flex h-90 flex-col items-center justify-center text-center"
  >
    <p className="font-body2-normal text-gray-9">
      저장한 노트를 불러오지 못했어요. 다시 불러온 뒤에 이어 쓸 수 있어요.
    </p>
    <Button
      type="button"
      variant="outlined"
      size="compact"
      isLoading={retrying}
      onClick={onRetry}
    >
      다시 불러오기
    </Button>
  </div>
);

/** 서버 저장에 실패해 기기에만 남았을 때의 한 줄. */
export const DraftSavedStatus = () => (
  <p
    role="status"
    data-testid="note-write-status"
    className="font-caption-normal text-system-warning"
  >
    저장하지 못해 이 기기에 초안을 남겼어요.
  </p>
);

/** 저장 단추가 꺼진 까닭을 계속 보인다(토스트는 사라진다). */
export const UnreadableNotice = () => (
  <p
    role="alert"
    data-testid="note-write-unreadable"
    className="font-body2-normal text-gray-9 p-card-pad"
  >
    저장한 노트를 해석하지 못해 지금은 저장할 수 없어요.
  </p>
);

/** 노트 상세에서 이 쪽을 확인하지 못했을 때의 안내. 확인하기 전에는 쓰지도 저장하지도 않는다. */
export const PageUnknownNotice = ({
  retrying,
  onRetry,
}: {
  retrying: boolean;
  onRetry: () => void;
}) => (
  <div
    role="alert"
    data-testid="note-write-page-unknown"
    className="gap-inline-gap flex flex-wrap items-center"
  >
    <p className="font-body2-normal text-red-6">
      이 쪽을 불러오지 못했어요. 지금은 쓰거나 저장할 수 없어요.
    </p>
    <Button
      variant="outlined"
      isLoading={retrying}
      onClick={onRetry}
    >
      다시 불러오기
    </Button>
  </div>
);
