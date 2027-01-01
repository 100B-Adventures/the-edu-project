'use client';

import { useEffect, useState } from 'react';

import Link from 'next/link';

import { useResumeQuery } from '@/features/app-shell/hooks/use-shell-queries';
import { useShellTrackQuery } from '@/features/app-shell/hooks/use-shell-track';
import { SHELL_CAPABILITIES } from '@/features/app-shell/model/shell-capabilities';
import {
  EbookNoticeDialog,
  MemberEbookNotice,
} from '@/features/home/components/odokgong-home/ebook-notice-dialog';
import { HomeAdSlot } from '@/features/home/components/odokgong-home/home-ad-slot';
import { HomeBestNotes } from '@/features/home/components/odokgong-home/home-best-notes';
import { HomeColumnList } from '@/features/home/components/odokgong-home/home-column-list';
import { HomeDeclarations } from '@/features/home/components/odokgong-home/home-declarations';
import { HomeNoteFan } from '@/features/home/components/odokgong-home/home-note-fan';
import { PublicEntryCards } from '@/features/home/components/odokgong-home/public-entry-cards';
import { TeacherVideoStrip } from '@/features/home/components/odokgong-home/teacher-video-strip';
import { useEbookOwnedQuery } from '@/features/home/components/odokgong-home/use-ebook-owned-query';
import {
  DEFAULT_HERO_VARIANT,
  HOME_HERO_COPY,
  JOIN_BLOCK,
  NOTE_SEARCH_CHIPS,
  PARENT_NOTE,
  PROGRAM_BOARD,
  STUDY_FLOW_FOUR,
  STUDY_FLOW_HEADING,
  TEACHER_VIDEOS,
} from '@/features/home/content/odokgong-home';
import {
  type HomeReview,
  backendExtras,
} from '@/features/mvp-h-slice3/api/backend-extras';
import { slice3Repository } from '@/features/mvp-h-slice3/api/slice3.repository';
import type { FeedItem } from '@/features/mvp-h-slice3/model/types';
import { useSession } from '@/providers/session/session-context';
import { OdokImage } from '@/shared/assets/odok-image';
import { Button } from '@/shared/components/ui/button';
import { PRIVATE, PUBLIC } from '@/shared/constants';
import { cn } from '@/shared/lib';
import { isMvpHSliceEnabled } from '@/shared/lib/mvp-h-slice';
import { Search } from 'lucide-react';

const RESUME_LABEL = {
  REVIEW: 'N회독',
  SOLVE: '풀던 문제',
  NOTE: '내 노트',
} as const;
const RESUME_HREF = {
  REVIEW: PRIVATE.DASHBOARD.STUDENT_REVIEW,
  SOLVE: PRIVATE.DASHBOARD.STUDENT,
  NOTE: PRIVATE.DASHBOARD.UNIT_NOTES,
} as const;

/** 로그인한 학생의 "이어서 하기" 한 줄. 할 것이 없으면 줄 자체를 그리지 않는다(N2). */
const ResumeLine = () => {
  const { data } = useResumeQuery();
  const item = data?.item;
  if (!item || (item.kind === 'REVIEW' && !isMvpHSliceEnabled())) return null;
  // 시안 home.html `.rb` 띠: 굵은 "이어서 하기" + 한 줄 + 오른쪽 "내 학습" 버튼.
  return (
    <section
      aria-label="이어서 하기"
      data-testid="home-resume"
      className="border-line-line1 rounded-card gap-content-gap px-card-pad flex flex-wrap items-center border bg-white py-2"
    >
      <b className="font-body1-heading text-text-main">이어서 하기</b>
      <span className="font-body2-normal text-gray-9 min-w-0 flex-1 truncate">
        {[item.title, item.subtitle].filter(Boolean).join(' · ')}
      </span>
      <Link
        href={RESUME_HREF[item.kind]}
        aria-label={`내 학습 · ${RESUME_LABEL[item.kind]}`}
        className="min-h-touch-min rounded-pill bg-odok-cta font-label-heading inline-flex items-center px-5 text-white"
      >
        내 학습
      </Link>
    </section>
  );
};

/** 로그인 학생의 58일·1:1 유형에 맞춰 버튼을 바꾼다(시안 r-paid·r-one). 유형을 못 읽으면 비로그인과 같다. */
const StudentEntryCards = () => {
  const { data } = useShellTrackQuery(true);
  // 못 읽었거나 아직이면 안 산 것으로 본다(지금 문구 그대로).
  const library = useEbookOwnedQuery();
  return (
    <PublicEntryCards
      ownsEbook={Boolean(library.data?.length)}
      track={data?.track}
      roomId={data?.primaryStudyRoomId}
    />
  );
};

/**
 * 시안 3.1.9 home.html 377~381 후기 띠(PRD AC-82c): 동의받은 후기가 있으면 옆으로 흐르는 띠, 동작 줄이기 설정이면 멈춘다.
 * 서버에 동의 후기가 없으면 예시를 지어내지 않고 칸을 그리지 않는다(75i).
 */
export const HomeReviews = () => {
  const [reviews, setReviews] = useState<HomeReview[]>([]);
  useEffect(() => {
    let active = true;
    void backendExtras.homeReviews(12).then((rows) => {
      if (active) setReviews(rows);
    });
    return () => {
      active = false;
    };
  }, []);
  if (reviews.length === 0) return null;
  // 띠가 끊기지 않게 같은 줄을 한 번 더 이어 붙인다(둘째 줄은 보조기기에서 숨긴다).
  const loop = reviews.length > 1;
  return (
    <section
      aria-label="후기"
      data-testid="home-reviews"
      className="border-line-line1 rounded-card p-card-pad gap-content-gap flex flex-col overflow-hidden border bg-white"
    >
      <h2 className="font-body2-heading text-text-main">후기</h2>
      <p className="font-caption-heading text-gray-9">
        오독공 프로그램 · 1:1 수업
      </p>
      <div className="overflow-x-auto motion-reduce:overflow-x-auto">
        <ul
          data-testid="home-review-track"
          className="home-review-track gap-content-gap flex w-max"
        >
          {(loop ? [...reviews, ...reviews] : reviews).map((review, index) => (
            <li
              key={`${review.id}-${index}`}
              data-testid="home-review-item"
              aria-hidden={index >= reviews.length ? true : undefined}
              className="font-body2-normal text-text-main border-line-line1 rounded-card p-card-pad w-72 shrink-0 border"
            >
              <q className="[quotes:none]">{review.body}</q>
              <small className="font-caption-normal text-gray-9 mt-1 block">
                {[review.authorLabel, review.gradeLabel]
                  .filter(Boolean)
                  .join(' · ')}
                {review.example ? ' · 예시' : ''}
              </small>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
};

const CommunityHighlights = () => {
  const [declarations, setDeclarations] = useState<FeedItem[]>([]);
  const [bestNotes, setBestNotes] = useState<FeedItem[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setFailed(false);
    setLoaded(false);
    void Promise.all([
      slice3Repository.feed('DECLARATION'),
      slice3Repository.feed('NOTE'),
    ])
      .then(([nextDeclarations, notes]) => {
        if (!active) return;
        setDeclarations(nextDeclarations.slice(0, 3));
        setBestNotes(notes.filter((note) => note.best).slice(0, 3));
      })
      .catch(() => {
        if (!active) return;
        setDeclarations([]);
        setBestNotes([]);
        setFailed(true);
      })
      .finally(() => {
        if (active) setLoaded(true);
      });
    return () => {
      active = false;
    };
  }, [attempt]);

  // 시안 E-HOME-2: 피드 API 가 실패해도 다른 섹션은 그대로 두고 이 칸만 한 줄 + 다시 불러오기.
  if (failed) {
    return (
      <section
        aria-label="커뮤니티"
        role="alert"
        data-testid="home-feed-error"
        className="border-line-line1 rounded-card p-card-pad gap-content-gap flex flex-wrap items-center justify-between border bg-white"
      >
        <p className="font-body2-heading text-text-main">
          불러오지 못했어요 · 다시
        </p>
        <Button
          type="button"
          variant="secondary"
          size="cta"
          className="rounded-pill"
          onClick={() => setAttempt((value) => value + 1)}
        >
          다시 불러오기
        </Button>
      </section>
    );
  }

  return (
    <>
      {SHELL_CAPABILITIES.bestNotes && (
        <HomeBestNotes
          items={bestNotes}
          loaded={loaded}
        />
      )}
      {SHELL_CAPABILITIES.declarations && declarations.length > 0 && (
        <HomeDeclarations items={declarations} />
      )}
    </>
  );
};

/**
 * 공부 흐름 그림(노트·풀이·백지·N회독·성과)의 링크. 학생 화면이라 비회원이 누르면 막힘 화면
 * ("로그인하면 이어서 볼 수 있어요", A013·AC-90f)을 서버가 먼저 내므로 비회원은 문서 이동으로 간다.
 */
const FlowLink = ({
  href,
  guest,
  children,
}: {
  href: string;
  guest: boolean;
  children: React.ReactNode;
}) =>
  guest ? (
    <a
      href={href}
      className="rounded-card block overflow-hidden"
    >
      {children}
    </a>
  ) : (
    <Link
      href={href}
      className="rounded-card block overflow-hidden"
    >
      {children}
    </Link>
  );

/**
 * 오독공 홈(FDD §5.2). 위에서 아래(시안 home.html 순서): 불안 문안·노트 부채꼴 →
 * 선생님 영상·칼럼 → 58일 큰 판과 공개 진입 → 노트 검색 칸 + 칩 → 커뮤니티 → 자기선언 → 공부하는 법 네 칸 → 가입.
 * 후기 칸은 서버 값이 없어 빈 상태로만 둔다(예시 후기를 지어내지 않는다).
 */
export const OdokgongHome = () => {
  const { member, status } = useSession();
  const copy = HOME_HERO_COPY[DEFAULT_HERO_VARIANT];
  const heroLines = copy.title.split('\n');
  const videos = SHELL_CAPABILITIES.homeVideos ? TEACHER_VIDEOS : [];

  return (
    <main
      /* 시안 .wrap: 1024 이상은 1280 안에서 좌우 40(본문 1200). */
      className="px-section-gap py-section-gap gap-block-gap shell:max-w-public-gnb shell:px-10 mx-auto flex w-full max-w-280 flex-col"
      data-testid="odokgong-home"
      data-odok-home
    >
      {member?.role === 'ROLE_STUDENT' && <ResumeLine />}
      <section
        aria-label="오독공 소개"
        /* 시안 _shell.css body{word-break:keep-all}: 낱말 중간에서 줄을 바꾸지 않는다 */
        className="gap-block-gap shell:pt-14 flex flex-col items-center pt-6 text-center break-keep"
        data-testid="home-hero"
      >
        <p className="font-label-heading text-orange-9">{copy.eyebrow}</p>
        <h1 className="font-display-hero text-gray-12">
          {heroLines[0]}
          <br />
          <em
            data-testid="home-hero-accent"
            className="text-odok-acc not-italic"
          >
            {heroLines[1]}
          </em>
        </h1>
        <p className="font-hero-sub text-gray-10 whitespace-pre-line">
          {copy.lead}
        </p>
        <div className="gap-content-gap shell:mt-4 shell:flex hidden flex-wrap justify-center">
          {SHELL_CAPABILITIES.levelTest && (
            <Link
              href="/level"
              className="min-h-control-lg px-button-wide-x rounded-pill bg-odok-key hover:bg-odok-key-hover active:bg-odok-key-press font-hero-cta inline-flex items-center justify-center text-white"
            >
              {PROGRAM_BOARD.levelCta}
            </Link>
          )}
          <Link
            href="/program"
            className="min-h-control-lg px-button-wide-x rounded-pill border-gray-4 font-hero-cta text-gray-12 inline-flex items-center justify-center border bg-white"
          >
            {PROGRAM_BOARD.cta}
          </Link>
        </div>
        {!member && (
          <p
            data-testid="home-parent-note"
            className="font-hero-note text-gray-10 mt-1 px-1"
          >
            {PARENT_NOTE.text}{' '}
            <Link
              href="/program"
              className="font-hero-note text-orange-9 underline underline-offset-3"
            >
              {PARENT_NOTE.link}
            </Link>
          </p>
        )}
      </section>

      <HomeNoteFan />

      <section
        aria-label="선생님 영상과 칼럼"
        data-testid="home-media"
        /* 시안 .med: 위아래 선, 1024 이상은 두 열(영상 | 칼럼)과 세로 선. */
        // 영상이 0개면 영상 칸이 없어서(D-142) 칼럼이 전체 폭을 쓴다.
        className={cn(
          'border-line-line1 shell:mb-11 mb-9 grid grid-cols-1 border-y',
          videos.length > 0 && 'shell:grid-cols-[minmax(0,2.1fr)_minmax(0,1fr)]'
        )}
      >
        <TeacherVideoStrip videos={videos} />
        <HomeColumnList beside={videos.length > 0} />
      </section>

      {member?.role === 'ROLE_STUDENT' ? (
        <StudentEntryCards />
      ) : (
        <PublicEntryCards />
      )}

      {/* 시안 .sbx: 베이지 바탕 칸 · 알약 검색 칸 · 칩 */}
      <section
        id="b8"
        aria-label="다른 학생 노트 찾기"
        className="bg-public-tint rounded-odok-intro shell:px-7 shell:py-6 mt-8 flex flex-col gap-3.5 p-4.5"
      >
        <h2 className="text-gray-12 text-xl font-black">다른 학생 노트 찾기</h2>
        <Link
          href={PUBLIC.COMMUNITY.BASE}
          className="border-public-line rounded-pill text-gray-9 hover:border-odok-cta shell:h-14 shell:text-base flex h-12.5 items-center gap-2.5 border-[1.5px] bg-white px-5 text-[length:var(--text-public-gnb-sm)] font-bold"
        >
          <Search
            aria-hidden
            className="text-gray-12 size-5 shrink-0"
          />
          <span className="truncate">
            단원, 문제 출처 (예: 미분계수, 2027 6월)
          </span>
        </Link>
        <ul className="flex flex-wrap gap-2">
          {NOTE_SEARCH_CHIPS.map((chip) => (
            <li key={chip}>
              <Link
                href={PUBLIC.COMMUNITY.BASE}
                className="rounded-pill border-public-line text-gray-12 hover:text-odok-cta hover:border-odok-cta inline-flex min-h-10 items-center border bg-white px-3.5 text-[length:var(--text-public-gnb-sm)] font-extrabold"
              >
                {chip}
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {(SHELL_CAPABILITIES.declarations || SHELL_CAPABILITIES.bestNotes) && (
        <CommunityHighlights />
      )}

      <HomeReviews />

      <section
        id="b6"
        aria-label="오독공으로 공부하는 법"
        className="gap-block-gap border-public-line mt-9 flex flex-col border-t pt-12"
      >
        <div className="gap-content-gap flex flex-col items-center text-center">
          <p className="font-label-heading text-orange-9">
            {STUDY_FLOW_HEADING.eyebrow}
          </p>
          <h2 className="text-odok-how-title-mobile shell:text-odok-how-title font-odok-heavy text-gray-12 leading-tight tracking-tight whitespace-pre-line">
            {STUDY_FLOW_HEADING.title}
          </h2>
        </div>
        {/* 시안 .hs: 1024 이상에서 짝수 줄은 그림이 왼쪽, 글이 오른쪽 */}
        <ol className="mt-3 flex flex-col gap-10">
          {STUDY_FLOW_FOUR.map((step, index) => (
            <li
              key={step.title}
              data-flipped={index % 2 === 1 || undefined}
              className={cn(
                'gap-grid-gap shell:gap-10 grid grid-cols-1 items-center',
                index % 2 === 1
                  ? 'shell:grid-cols-[minmax(0,1.3fr)_minmax(0,0.9fr)]'
                  : 'shell:grid-cols-[minmax(0,0.9fr)_minmax(0,1.3fr)]'
              )}
            >
              <div
                className={cn(
                  'gap-content-gap flex flex-col',
                  index % 2 === 1 && 'shell:order-2'
                )}
              >
                <h3 className="text-odok-how-step-mobile shell:text-odok-how-step font-odok-heavy text-text-main leading-tight tracking-tight">
                  {step.title}
                </h3>
                <p className="font-body1-normal text-gray-10">{step.body}</p>
                <span className="rounded-button bg-orange-1 px-button-chip-x font-label-heading text-orange-9 inline-block self-start py-1.5">
                  {step.highlight}
                </span>
              </div>
              <FlowLink
                href={step.href}
                guest={!member}
              >
                <OdokImage
                  src={step.img}
                  alt={step.alt}
                  data-testid="home-flow-image"
                  className="rounded-card border-line-line1 w-full border object-cover"
                />
              </FlowLink>
            </li>
          ))}
        </ol>
      </section>

      {!member && (
        <section
          aria-label="가입"
          className="gap-content-gap flex flex-col items-center py-6 text-center"
        >
          <p className="font-label-heading text-orange-9">
            {JOIN_BLOCK.eyebrow}
          </p>
          <h2 className="font-title-heading font-odok-heavy text-gray-12">
            {JOIN_BLOCK.title}
          </h2>
          <Link
            href={PUBLIC.CORE.LOGIN}
            className="min-h-control-lg px-button-wide-x rounded-pill bg-odok-cta font-label-heading inline-flex items-center justify-center text-white"
          >
            {JOIN_BLOCK.cta}
          </Link>
        </section>
      )}

      <HomeAdSlot />
      {/* 로그인 확인 중이거나 확인에 실패하면 누구인지 몰라 비회원 팝업을 붙이지 않는다. */}
      {!member && status === 'unauthenticated' && <EbookNoticeDialog />}
      {member?.role === 'ROLE_STUDENT' && (
        <MemberEbookNotice
          key={member.id}
          viewer={String(member.id)}
        />
      )}
    </main>
  );
};
