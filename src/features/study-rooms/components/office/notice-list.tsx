'use client';

import { useRef, useState } from 'react';

import type { Notice } from '@/entities/shell';
import {
  useNoticeMutations,
  useNoticesQuery,
} from '@/features/app-shell/hooks/use-shell-queries';
import { monthDayLabel } from '@/features/app-shell/model/format';
import { ScreenState } from '@/shared/components/screen-state';
import {
  Button,
  Input,
  Textarea,
  showBottomToast,
} from '@/shared/components/ui';
import { StatusBadge } from '@/shared/components/ui/status-badge';
import { cn } from '@/shared/lib';
import { createId } from '@/shared/lib/create-id';

type NoticeListProps = {
  roomId: number;
  role: 'student' | 'teacher';
};

/** 시안 E-ROOM-5(긴 글): 이만큼을 넘으면 세 줄로 접고 "펼치기" 를 둔다. */
export const NOTICE_FOLD_CHARS = 120;
export const isLongNoticeBody = (body: string) =>
  body.length > NOTICE_FOLD_CHARS || body.split('\n').length > 3;

const TITLE_MAX = 120;
const BODY_MAX = 4000;

const NoticeForm = ({
  roomId,
  onDone,
}: {
  roomId: number;
  onDone: () => void;
}) => {
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [pinned, setPinned] = useState(false);
  const [failed, setFailed] = useState(false);
  const { create } = useNoticeMutations(roomId);
  const ready = title.trim().length > 0 && body.trim().length > 0;
  const idempotencyKey = useRef<string | null>(null);
  if (idempotencyKey.current === null) {
    idempotencyKey.current = `notice-${createId()}`;
  }

  return (
    <form
      className="border-line-line1 rounded-card p-card-pad gap-content-gap flex flex-col border bg-white"
      onSubmit={(event) => {
        event.preventDefault();
        if (!ready) return;
        setFailed(false);
        create.mutate(
          {
            input: { title, body, pinned },
            idempotencyKey: idempotencyKey.current!,
          },
          {
            onSuccess: () => {
              idempotencyKey.current = `notice-${createId()}`;
              setTitle('');
              setBody('');
              setPinned(false);
              showBottomToast('공지를 올렸어요');
              onDone();
            },
            onError: () => {
              setFailed(true);
              showBottomToast('저장하지 못했어요 · 다시 눌러 주세요');
            },
          }
        );
      }}
    >
      <Input
        value={title}
        maxLength={TITLE_MAX}
        onChange={(event) => setTitle(event.target.value)}
        placeholder="공지 제목"
        aria-label="공지 제목"
      />
      <Textarea
        value={body}
        maxLength={BODY_MAX}
        onChange={(event) => setBody(event.target.value)}
        placeholder="공지 내용"
        aria-label="공지 내용"
      />
      {failed && (
        <p
          role="alert"
          data-testid="notice-save-failed"
          className="font-body2-heading text-system-warning"
        >
          저장하지 못했어요 · 다시 눌러 주세요. 쓴 내용은 그대로 남아 있어요.
        </p>
      )}
      <label className="font-body2-normal text-gray-10 gap-content-gap min-h-touch-min flex items-center">
        <input
          type="checkbox"
          checked={pinned}
          onChange={(event) => setPinned(event.target.checked)}
        />
        위에 고정
      </label>
      <div className="gap-content-gap flex">
        <Button
          type="submit"
          size="small"
          disabled={!ready || create.isPending}
        >
          공지 올리기
        </Button>
        <Button
          type="button"
          size="small"
          variant="outlined"
          onClick={onDone}
        >
          취소
        </Button>
      </div>
    </form>
  );
};

const NoticeRow = ({
  notice,
  roomId,
  canEdit,
}: {
  notice: Notice;
  roomId: number;
  canEdit: boolean;
}) => {
  const { remove } = useNoticeMutations(roomId);
  const [open, setOpen] = useState(false);
  const long = isLongNoticeBody(notice.body);
  return (
    <li className="border-line-line1 rounded-card p-card-pad gap-content-gap flex flex-col border bg-white">
      <div className="gap-content-gap flex items-center">
        {notice.pinned && (
          <StatusBadge
            variant="primary"
            label="고정"
          />
        )}
        <h3 className="font-body2-heading text-text-main text-single-line">
          {notice.title}
        </h3>
      </div>
      <p
        data-testid="notice-body"
        className={cn(
          'font-body2-normal text-gray-10 whitespace-pre-wrap',
          long && !open && 'line-clamp-3'
        )}
      >
        {notice.body}
      </p>
      {long && (
        <Button
          variant="ghost"
          size="compact"
          className="self-start"
          aria-expanded={open}
          onClick={() => setOpen((prev) => !prev)}
        >
          {open ? '접기' : '펼치기'}
        </Button>
      )}
      <div className="font-caption-normal text-gray-8 flex items-center justify-between">
        <span>
          {notice.authorName ? `${notice.authorName} · ` : ''}
          {monthDayLabel(notice.regDate)}
        </span>
        {canEdit && (
          <Button
            variant="ghost"
            size="compact"
            disabled={remove.isPending}
            onClick={() => remove.mutate(notice.id)}
          >
            지우기
          </Button>
        )}
      </div>
    </li>
  );
};

/** 교무실 공지 탭. 학생은 읽기만, 그 방 선생님은 올리고 지운다. 0건이면 안내 한 줄. */
export const NoticeList = ({ roomId, role }: NoticeListProps) => {
  const query = useNoticesQuery(role, roomId);
  const notices = query.data ?? [];
  const forbidden =
    (query.error as { response?: { status?: number } } | null)?.response
      ?.status === 403;
  const [writing, setWriting] = useState(false);
  const openWriter = (
    <Button
      size="small"
      onClick={() => setWriting(true)}
      data-testid="notice-write-open"
    >
      {notices.length === 0 ? '첫 공지 쓰기' : '공지 쓰기'}
    </Button>
  );

  return (
    <div
      className="gap-block-gap flex flex-col"
      data-testid="notice-list"
    >
      {role === 'teacher' && writing && (
        <NoticeForm
          roomId={roomId}
          onDone={() => setWriting(false)}
        />
      )}
      {role === 'teacher' && !writing && notices.length > 0 && (
        <div className="flex">{openWriter}</div>
      )}
      <ScreenState
        status={
          forbidden
            ? 'forbidden'
            : query.isError
              ? 'error'
              : query.isPending
                ? 'loading'
                : notices.length === 0
                  ? 'empty'
                  : 'ready'
        }
        error={{ onRetry: () => query.refetch() }}
        empty={{
          title: '아직 공지가 없어요',
          action: role === 'teacher' && !writing ? openWriter : undefined,
        }}
        forbidden={{ title: '이 방의 구성원이 아니에요' }}
      >
        <ul className="gap-block-gap flex flex-col">
          {notices.map((notice) => (
            <NoticeRow
              key={notice.id}
              notice={notice}
              roomId={roomId}
              canEdit={role === 'teacher'}
            />
          ))}
        </ul>
      </ScreenState>
    </div>
  );
};
