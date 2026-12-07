import Link from 'next/link';

import { PRIVATE } from '@/shared/constants';

const STEP_LINK =
  'font-label-heading text-orange-11 min-h-touch-min inline-flex items-center underline underline-offset-4';

/**
 * 시안 3.1.9 home.html `.off2` 의 "전자책부터, 이 순서로 와요"(7회차 QA D7-07).
 * 전자책 → 레벨 테스트 → 58일 순서와 1:1 수업 신청서 줄. 5기 시작 인원 같은 숫자는 서버 값이 없어 쓰지 않는다.
 */
export const HomeOrderSteps = ({ levelEnabled }: { levelEnabled: boolean }) => (
  <section
    aria-label="전자책 · 58일 프로그램 · 1:1 수업"
    data-testid="home-order-steps"
    className="border-line-line1 rounded-card p-card-pad gap-block-gap flex flex-col border bg-white"
  >
    <header className="gap-inline-gap flex flex-wrap items-baseline">
      <h2 className="font-headline2-heading text-text-main">
        전자책부터, 이 순서로 와요
      </h2>
      <small className="font-body2-normal text-gray-9">
        읽고 · 내 수준을 재고 · 58일을 시작해요
      </small>
    </header>
    <ol className="gap-grid-gap desktop:grid-cols-3 grid grid-cols-1">
      <li className="bg-gray-1 rounded-card p-content-gap gap-inline-gap flex flex-col">
        <span className="font-caption-heading text-orange-10">1 · 전자책</span>
        <h3 className="font-body1-heading text-text-main">
          당신은 1등급을 원하지 않는다
        </h3>
        <p className="font-body2-normal text-gray-9">
          이론편 + 실전편 · 조성진 선생님
        </p>
        <Link
          href="/checkout"
          className={STEP_LINK}
        >
          메일로 받은 쿠폰이 있어요
        </Link>
        <Link
          href="/checkout"
          className={STEP_LINK}
        >
          전자책 구매하기
        </Link>
      </li>
      <li className="bg-gray-1 rounded-card p-content-gap gap-inline-gap flex flex-col">
        <span className="font-caption-heading text-orange-10">
          2 · 레벨 테스트
        </span>
        <h3 className="font-body1-heading text-text-main">
          책을 읽고 내 수준을 재요
        </h3>
        <p className="font-body2-normal text-gray-9">
          무료 · 풀이 과정을 AI 가 먼저 봐요
        </p>
        {levelEnabled && (
          <Link
            href="/level"
            className={STEP_LINK}
          >
            레벨 테스트 받기
          </Link>
        )}
      </li>
      <li className="bg-gray-1 rounded-card p-content-gap gap-inline-gap flex flex-col">
        <span className="font-caption-heading text-orange-10">
          3 · 58일 프로그램
        </span>
        <h3 className="font-body1-heading text-text-main">
          아무나 받지 않아요
        </h3>
        <p className="font-body2-normal text-gray-9">
          레벨 테스트 뒤 선생님이 확인하고 시작해요
        </p>
        {levelEnabled && (
          <Link
            href="/level"
            className={STEP_LINK}
          >
            레벨 테스트부터
          </Link>
        )}
      </li>
    </ol>
    <div className="border-line-line1 rounded-card p-content-gap gap-content-gap flex flex-wrap items-center justify-between border">
      <span className="flex min-w-0 flex-col">
        <b className="font-body2-heading text-text-main">
          지금 조성진 선생님께 수업받고 있나요?
        </b>
        <small className="font-caption-normal text-gray-9">
          지금 수업받고 있는 학생용 1:1 스터디룸이에요
        </small>
      </span>
      <Link
        href={PRIVATE.DASHBOARD.STUDENT_ROOM}
        className="border-line-line2 rounded-pill font-label-heading text-text-main min-h-touch-min inline-flex items-center border px-4"
      >
        수업 신청서 쓰기
      </Link>
    </div>
  </section>
);
