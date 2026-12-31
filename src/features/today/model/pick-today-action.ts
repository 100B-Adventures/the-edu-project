import type { TodayTaskItem } from '@/entities/shell';
import { PRIVATE, PUBLIC } from '@/shared/constants';
import { withTeacherTitle } from '@/shared/lib/teacher-title';

import { hrefOfTodayLink } from './today-link';

export type TodayTodo = {
  id: number;
  title: string;
  status: 'TODO' | 'DONE' | 'SKIPPED' | 'NOT_DONE';
  assignerRole: 'SELF' | 'TEACHER';
  /** 주 시작 날짜 문자열(YYYY-MM-DD). 마감 필드가 없어 이 값으로 가까운 순을 가른다. */
  weekOf: string;
};

export type TodayInput = {
  todos: TodayTodo[];
  /** 조각 1이 꺼지면 N회독 조회·주소를 행동 후보에서 제외한다. */
  reviewEnabled?: boolean;
  /** 오늘 마감인 N회독 카드 수. */
  reviewDueCount: number;
  /** 오늘의 문제 큐 첫 항목. */
  firstProblem?: { challengeId: number | null; reason: string } | null;
};

export type TodayAction = {
  kind: 'TODO' | 'REVIEW' | 'PROBLEM' | 'EMPTY';
  title: string;
  subtitle?: string;
  /** 이동이면 href, 할 일 완료 표시면 todoId(화면이 완료 요청을 보낸다). */
  cta: { label: string; href?: string; todoId?: number };
};

/**
 * 오늘 할 일 하나를 고른다(FDD §5.3, AC-46a·c).
 * ①선생님이 준 할 일 중 가까운 것 ②오늘 마감 N회독 ③오늘의 문제 첫 항목 ④없으면 N회독 권유.
 * 밀린 일이 있어도 질책 어법을 쓰지 않는다(AC-46e).
 */
export const pickTodayAction = ({
  todos,
  reviewEnabled = true,
  reviewDueCount,
  firstProblem,
}: TodayInput): TodayAction => {
  const teacherTodo = todos
    .filter((todo) => todo.status === 'TODO' && todo.assignerRole === 'TEACHER')
    .sort((a, b) => a.weekOf.localeCompare(b.weekOf) || a.id - b.id)[0];
  if (teacherTodo) {
    return {
      kind: 'TODO',
      title: teacherTodo.title,
      subtitle: '선생님이 준 할 일이에요',
      cta: { label: '다 했어요', todoId: teacherTodo.id },
    };
  }
  if (reviewEnabled && reviewDueCount > 0) {
    return {
      kind: 'REVIEW',
      title: `오늘 다시 볼 문제 ${reviewDueCount}개`,
      subtitle: '잊기 전에 한 번 더 봐요',
      cta: { label: 'N회독 하기', href: PRIVATE.DASHBOARD.STUDENT_REVIEW },
    };
  }
  if (firstProblem?.challengeId) {
    return {
      kind: 'PROBLEM',
      title: '오늘의 문제 하나',
      subtitle: firstProblem.reason,
      cta: {
        label: '풀어보기',
        href: PUBLIC.OPEN_CHALLENGE.DETAIL(firstProblem.challengeId),
      },
    };
  }
  return {
    kind: 'EMPTY',
    title: '오늘은 받은 것도 할 일도 없어요',
    subtitle: reviewEnabled
      ? '어제 막힌 문제를 하나 다시 풀어 볼까요?'
      : '내 노트를 가볍게 훑어볼까요?',
    cta: reviewEnabled
      ? { label: 'N회독 하기', href: PRIVATE.DASHBOARD.STUDENT_REVIEW }
      : { label: '내 노트 보기', href: PRIVATE.DASHBOARD.UNIT_NOTES },
  };
};

export type TodayTask = {
  key: string;
  kind: 'TODO' | 'REVIEW' | 'PROBLEM' | 'NOTE_WRITE' | 'PRACTICE_SET' | 'BLOCK';
  title: string;
  meta: string;
  /** 유형 연습 줄의 문제 격자(N12 grid, 시안 .pg). 푼 것은 done, 첫 안 푼 칸이 다음 별. */
  /** 핀 고치기 줄의 핀 수(N12 pinCount). */
  pinCount?: number;
  grid?: { no: number; challengeId: number | null; done: boolean }[];
  /** 서버(N12)가 준 줄 사진. 없으면 글 줄. */
  photo?: { url: string; alt: string } | null;
  /** 펼침 때 사진 위에 그릴 핀 표식과 마지막 한마디(N12 detail). */
  pins?: { n: number; x: number; y: number }[];
  say?: string | null;
  /** 한마디를 한 사람(N12 detail.say.from). 선생님이면 아바타, AI 면 AI 동그라미로 그린다. */
  sayFrom?: { kind: string; name: string; avatarUrl?: string | null } | null;
  done?: boolean;
  cta: { label: string; href?: string; todoId?: number };
};

const CTA_LABEL: Record<string, string> = {
  PIN_FIX: '노트 다시 쓰기',
  REVIEW: 'N회독 열기',
  PROBLEM: '풀어보기',
  NOTE_WRITE: '개념노트 쓰기',
  BLANK_RETRY: '백지에 풀기',
};

/**
 * 서버 N12 줄 → 화면 줄. link.type 이 TODO_DONE 이면 이동이 아니라 완료 표시(todoId)를 주고,
 * 그 밖에는 주소 표(today-link)로 도착 화면을 정한다. 주소를 못 정하는 줄은 버튼 없이 글로만 둔다.
 */
/** 메타에 핀 수가 없으면 "· 핀 N" 을 붙인다(시안 줄 메타의 핀 알약). */
const withPinCount = (meta: string, pinCount: number | null | undefined) =>
  pinCount && !meta.includes('핀')
    ? `${meta ? `${meta} · ` : ''}핀 ${pinCount}`
    : meta;

export const tasksFromServer = (
  items: TodayTaskItem[],
  /** 학생 유형. 혼자 하는 학생(FREE)의 핀 고치기는 시안처럼 "이어서 쓰기"(M25)로 부른다. */
  options?: { track?: string | null }
): TodayTask[] =>
  items.map((item) => {
    const done = item.status === 'DONE';
    const base = {
      key: item.id,
      kind: (item.kind === 'REVIEW' ||
      item.kind === 'PROBLEM' ||
      item.kind === 'NOTE_WRITE' ||
      item.kind === 'PRACTICE_SET'
        ? item.kind
        : 'TODO') as TodayTask['kind'],
      grid: item.grid ?? undefined,
      title: item.title,
      meta: withPinCount(
        item.meta ??
          (item.from ? `${withTeacherTitle(item.from.name)}이 준 할 일` : ''),
        item.pinCount
      ),
      pinCount: item.pinCount ?? undefined,
      photo: item.photo ?? null,
      pins: item.detail?.pins ?? [],
      say: item.detail?.say?.text ?? null,
      sayFrom: item.detail?.say?.from ?? null,
      done,
    };
    if (item.link.type === 'TODO_DONE') {
      const todoId = item.link.params?.todoId;
      return {
        ...base,
        cta: {
          label: done ? '완료했어요' : '다 했어요',
          todoId: typeof todoId === 'number' && !done ? todoId : undefined,
        },
      };
    }
    const href = hrefOfTodayLink(item.link, { view: item.kind === 'PIN_FIX' });
    const left = item.grid?.filter((cell) => !cell.done).length ?? 0;
    // M25: 쓰던 노트(쪽 번호가 있는 쓰기 링크)는 "이어서 쓰기", 시안 free 줄처럼 혼자 하는 학생의 핀 고치기도 같은 말을 쓴다.
    const resuming =
      (item.link.type === 'NOTE_WRITE' &&
        typeof item.link.params?.pageId === 'number') ||
      (item.kind === 'PIN_FIX' && options?.track === 'FREE');
    const label =
      item.kind === 'PRACTICE_SET'
        ? left > 0
          ? `남은 ${left}문제 풀러 가기`
          : '다시 풀어 보기'
        : resuming
          ? '이어서 쓰기'
          : (CTA_LABEL[item.kind] ?? '열기');
    return {
      ...base,
      // 시안 free 첫 줄의 AI 한 줄은 'AI 표시: …' 로 시작한다.
      say:
        resuming && base.say && base.sayFrom?.kind === 'AI'
          ? `AI 표시: ${base.say}`
          : base.say,
      cta: { label, href: href ?? undefined },
    };
  });

const MAX_TASKS = 5;

/**
 * 오늘 할 일 줄 목록(FDD §18.5 줄 순서 중 클라이언트가 가진 원천): 선생님이 준 할 일 → 오늘 마감 N회독 →
 * 오늘의 문제 첫 항목 → 내가 만든 할 일. 최대 5줄. 줄마다 가는 곳이 있으면 href, 없으면 완료 표시(todoId).
 * 할 일 응답에 도착 화면 필드가 없어 할 일 줄은 완료 표시만 준다(서버 N12 `link` 가 생기면 그 값으로 바꾼다).
 */
export const buildTodayTasks = ({
  todos,
  reviewEnabled = true,
  reviewDueCount,
  firstProblem,
}: TodayInput): TodayTask[] => {
  const open = todos
    .filter((todo) => todo.status === 'TODO')
    .sort((a, b) => a.weekOf.localeCompare(b.weekOf) || a.id - b.id);
  const toTask = (todo: TodayTodo): TodayTask => ({
    key: `todo-${todo.id}`,
    kind: 'TODO',
    title: todo.title,
    meta:
      todo.assignerRole === 'TEACHER' ? '선생님이 준 할 일' : '내가 정한 할 일',
    cta: { label: '다 했어요', todoId: todo.id },
  });
  const tasks: TodayTask[] = open
    .filter((todo) => todo.assignerRole === 'TEACHER')
    .map(toTask);
  if (reviewEnabled && reviewDueCount > 0) {
    tasks.push({
      key: 'review',
      kind: 'REVIEW',
      title: `오늘 다시 볼 문제 ${reviewDueCount}개`,
      meta: '잊기 전에 한 번 더 봐요',
      cta: { label: 'N회독 열기', href: PRIVATE.DASHBOARD.STUDENT_REVIEW },
    });
  }
  if (firstProblem?.challengeId) {
    tasks.push({
      key: 'problem',
      kind: 'PROBLEM',
      title: '오늘의 문제 하나',
      meta: firstProblem.reason,
      cta: {
        label: '풀어보기',
        href: PUBLIC.OPEN_CHALLENGE.DETAIL(firstProblem.challengeId),
      },
    });
  }
  tasks.push(
    ...open.filter((todo) => todo.assignerRole !== 'TEACHER').map(toTask)
  );
  return tasks.slice(0, MAX_TASKS);
};
