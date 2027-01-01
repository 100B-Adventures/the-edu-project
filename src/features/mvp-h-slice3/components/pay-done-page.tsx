'use client';

import { useEffect, useRef, useState } from 'react';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';

import { ODOK_ASSETS } from '@/shared/assets/odok-assets';
import { OdokImage } from '@/shared/assets/odok-image';
import { Button } from '@/shared/components/ui/button';
import { cn } from '@/shared/lib';
import { isAxiosError } from 'axios';
import { BookOpen, Check, Clock, FileText, Target } from 'lucide-react';

import { slice3Repository } from '../api/slice3.repository';
import { startEbookPdfDownload } from '../model/ebook-pdf';
import { reportPurchase } from '../model/report-purchase';
import type { Program } from '../model/types';

type PayDoneStatus =
  | 'confirming'
  | 'activating'
  | 'done'
  | 'pending'
  | 'error'
  | 'notfound';

const won = (amount: number) => `${amount.toLocaleString('ko-KR')}원`;

/** 시안 pay-done.html `.ok`: 88px 원 안의 큰 표시. 확인 중에는 회색 바탕 시계. */
const DoneBadge = ({ waiting }: { waiting?: boolean }) => (
  <span
    aria-hidden="true"
    className={cn(
      'size-odok-done-icon grid shrink-0 place-items-center rounded-full text-white',
      waiting ? 'bg-line-line2' : 'bg-orange-9'
    )}
  >
    {waiting ? (
      <Clock className="size-odok-done-icon-glyph" />
    ) : (
      <Check
        className="size-odok-done-icon-glyph"
        strokeWidth={3}
      />
    )}
  </span>
);

const DoneTitle = ({ children }: { children: string }) => (
  <h1 className="text-odok-done-title text-text-main font-black tracking-tight">
    {children}
  </h1>
);

/** 시안 `.rc`: 80px 그림 + 이름 + 보조 줄. */
const ReceiptCard = ({
  src,
  alt,
  name,
  meta,
}: {
  src: string;
  alt: string;
  name: string;
  meta: string;
}) => (
  <section
    data-testid="pay-done-receipt"
    className="border-line-line1 rounded-odok-done-card p-odok-done-card-pad gap-odok-done-gap grid w-full grid-cols-[var(--spacing-odok-done-thumb)_minmax(0,1fr)] items-center border bg-white text-left"
  >
    <OdokImage
      src={src}
      alt={alt}
      data-testid="checkout-product-image"
      className="w-odok-done-thumb rounded-card aspect-[3/4] object-cover"
    />
    <div className="min-w-0">
      <b className="text-odok-done-card-title text-text-main font-bold">
        {name}
      </b>
      <small className="text-gray-9 block font-bold">{meta}</small>
    </div>
  </section>
);

/** 시안 `.nx`: 주황 2px 테두리 강조 카드 + 오른쪽 버튼(휴대폰은 줄바꿈 뒤 전폭). */
const NextCard = ({
  icon,
  title,
  meta,
  href,
  onAction,
  action,
}: {
  icon: 'book' | 'target' | 'file';
  title: string;
  meta: string;
  /** 이동 단추. 이동이 아니라 그 자리 동작이면 onAction 을 준다. */
  href?: string;
  onAction?: () => void;
  action: string;
}) => (
  <section
    data-testid="pay-done-next"
    className="border-orange-9 rounded-odok-done-card p-odok-done-card-pad gap-odok-done-gap bg-orange-1 max-shell:flex-wrap flex w-full items-center border-2 text-left"
  >
    {icon === 'book' ? (
      <BookOpen
        aria-hidden="true"
        className="size-odok-done-next-icon text-orange-9 shrink-0"
      />
    ) : icon === 'file' ? (
      <FileText
        aria-hidden="true"
        className="size-odok-done-next-icon text-orange-9 shrink-0"
      />
    ) : (
      <Target
        aria-hidden="true"
        className="size-odok-done-next-icon text-orange-9 shrink-0"
      />
    )}
    <div className="min-w-0 flex-1">
      <b className="text-odok-done-card-title text-text-main block font-bold">
        {title}
      </b>
      <small className="text-gray-10 font-bold">{meta}</small>
    </div>
    {href ? (
      <Button
        asChild
        variant="key"
        size="cta"
        className="max-shell:ml-0 max-shell:w-full ml-auto"
      >
        <Link href={href}>{action}</Link>
      </Button>
    ) : (
      <Button
        variant="key"
        size="cta"
        data-testid="pay-done-pdf"
        onClick={onAction}
        className="max-shell:ml-0 max-shell:w-full ml-auto"
      >
        {action}
      </Button>
    )}
  </section>
);

const ChipLink = ({ href, children }: { href: string; children: string }) => (
  <Button
    asChild
    size="chip"
    variant="outlined"
  >
    <Link href={href}>{children}</Link>
  </Button>
);

/** 시안 pay-done.html `.btn.ghost`: 흰 바탕 52px 테두리 단추. */
const GhostLink = ({ href, children }: { href: string; children: string }) => (
  <Button
    asChild
    variant="outlined"
    className="border-line-line1"
  >
    <Link href={href}>{children}</Link>
  </Button>
);

/** 시안 `.steps`: 결제 → 선생님 판단 → 1일차. 점은 끝난 단계만 주황. */
const Steps = ({
  steps,
}: {
  steps: Array<{ label: string; done: boolean; current?: boolean }>;
}) => (
  <ol
    data-testid="pay-done-steps"
    className="gap-content-gap flex w-full flex-col text-left"
  >
    {steps.map((step, index) => (
      <li
        key={step.label}
        // FDD PY4: 지금 단계(PENDING 은 2단계, ACTIVE 는 3단계)를 강조한다.
        aria-current={step.current ? 'step' : undefined}
        data-current={step.current ? 'true' : undefined}
        className={cn(
          'border-line-line1 min-h-odok-done-step-h gap-block-gap flex items-center border-b font-bold',
          step.current && 'bg-orange-1 text-orange-11'
        )}
      >
        <i
          aria-hidden="true"
          className={cn(
            'size-odok-done-step-dot font-caption-heading grid shrink-0 place-items-center rounded-full border-2 not-italic',
            step.done
              ? 'border-orange-9 bg-orange-9 text-white'
              : 'border-line-line1 text-text-main'
          )}
        >
          {step.done ? '✓' : index + 1}
        </i>
        {step.label}
      </li>
    ))}
  </ol>
);

/** 이용권이 열렸는지는 서재 응답에 책이 실제로 있는지로 본다. 403 은 빈 목록으로 오므로 빈 목록은 아직 안 열린 것이다. */
const requireBookInLibrary = async () => {
  const books = await slice3Repository.library();
  if (books.length === 0) throw new Error('LIBRARY_EMPTY');
};

export const PayDonePage = () => {
  const params = useSearchParams();
  // FDD PY3: '다시 확인'은 누르면 확인 호출 1회, 연타해도 1회.
  const [rechecking, setRechecking] = useState(false);
  const recheckedRef = useRef(false);
  const recheck = () => {
    if (recheckedRef.current) return;
    recheckedRef.current = true;
    setRechecking(true);
    window.location.reload();
  };
  const once = useRef(false);
  const mounted = useRef(true);
  useEffect(
    () => () => {
      mounted.current = false;
    },
    []
  );
  const [status, setStatus] = useState<PayDoneStatus>('confirming');
  const [program, setProgram] = useState<Program | null>(null);
  const type = params.get('type') === 'ebook' ? 'ebook' : 'program';
  const amount = Number(params.get('amount'));
  /** 쿠폰으로 0원 담은 뒤(M96): 결제 확인 호출 없이 서재에 들어왔는지만 본다. */
  const free = params.get('free') === '1' && type === 'ebook';

  useEffect(() => {
    if (once.current) return;
    once.current = true;
    const paymentKey = params.get('paymentKey') ?? '';
    const orderKey = params.get('orderId') ?? '';
    const paid = Number(params.get('amount'));
    if (free) {
      void (async () => {
        setStatus('activating');
        for (let attempt = 0; attempt < 5; attempt += 1) {
          try {
            await requireBookInLibrary();
            if (mounted.current) setStatus('done');
            return;
          } catch {
            if (attempt < 4) {
              await new Promise((resolve) => window.setTimeout(resolve, 2000));
            }
          }
        }
        if (mounted.current) setStatus('pending');
      })();
      return;
    }
    // 주소에 결제 정보가 하나도 없으면 있는 주문이 아니다. 남의 주문도 같은 말로만 답한다(시안 E-PDN-2).
    if (!paymentKey && !orderKey && !params.get('amount')) {
      setStatus('notfound');
      return;
    }
    if (!paymentKey || !orderKey || !Number.isSafeInteger(paid) || paid < 0) {
      setStatus('error');
      return;
    }
    let active = true;
    const confirmAndWaitForAccess = async () => {
      try {
        const confirmed = await slice3Repository.confirmOrder(
          paymentKey,
          orderKey,
          paid
        );
        // 측정은 화면 진행을 기다리게 하지 않는다.
        if (confirmed?.status === 'PAID') {
          void reportPurchase(confirmed.orderId);
        }
        if (!active) return;
        setStatus('activating');
        for (let attempt = 0; attempt < 5; attempt += 1) {
          try {
            if (type === 'ebook') await requireBookInLibrary();
            else if (active) setProgram(await slice3Repository.program());
            if (active) setStatus('done');
            return;
          } catch {
            if (attempt < 4) {
              await new Promise((resolve) => window.setTimeout(resolve, 2000));
            }
          }
        }
        if (active) setStatus('pending');
      } catch (caught) {
        const code = isAxiosError(caught) ? caught.response?.status : undefined;
        if (active)
          setStatus(code === 403 || code === 404 ? 'notfound' : 'error');
      }
    };
    void confirmAndWaitForAccess();
    return () => {
      active = false;
    };
  }, [params, type, free]);

  const waiting = status !== 'done';
  const receiptMeta = free
    ? '실전편 메일 신청자 무료 · PDF'
    : Number.isSafeInteger(amount)
      ? type === 'ebook'
        ? `${won(amount)} · PDF`
        : won(amount)
      : 'PDF';
  const dayNo = Math.max(program?.currentDay ?? 1, 1);

  return (
    <main
      data-testid="mvp-h-slice3-page"
      data-odok-white
      className="max-w-odok-done pt-odok-done-pad-top pb-odok-done-pad-bottom px-odok-done-pad-x max-shell:pt-odok-done-pad-top-mobile max-shell:pb-odok-done-pad-bottom-mobile max-shell:px-section-gap gap-odok-done-gap mx-auto flex w-full flex-col items-center text-center"
    >
      <DoneBadge waiting={waiting} />
      {status === 'confirming' || status === 'activating' ? (
        <>
          <DoneTitle>결제를 확인하고 있어요</DoneTitle>
          <span
            role="status"
            data-testid="slice3-status"
            className="font-caption-heading text-gray-9 bg-gray-2 rounded-pill px-button-chip-x min-h-control-sm inline-flex items-center"
          >
            처리 중이에요
          </span>
          <p className="font-body2-normal text-gray-9">
            {status === 'confirming'
              ? '자리를 잡고 있어요. 10초 안에 끝나요'
              : '사용 권한을 확인하고 있어요. 10초 안에 끝나요'}
          </p>
          {/* 1023 이하는 아래 탭이 없어 여기서 나간다 */}
          <Button
            variant="outlined"
            asChild
          >
            <Link href="/dashboard/student">내 학습으로</Link>
          </Button>
        </>
      ) : status === 'pending' ? (
        <>
          <DoneTitle>결제는 완료됐고 등록을 확인하고 있어요</DoneTitle>
          <span
            role="status"
            data-testid="slice3-status"
            className="font-caption-heading text-gray-9 bg-gray-2 rounded-pill px-button-chip-x min-h-control-sm inline-flex items-center"
          >
            다시 결제하지 마세요 · 등록 확인이 늦어지고 있어요
          </span>
          <p className="font-body2-heading text-text-main">
            확인되면 알려 드려요
          </p>
          <div className="gap-content-gap flex flex-wrap justify-center">
            <Button
              variant="outlined"
              onClick={recheck}
              disabled={rechecking}
            >
              다시 확인
            </Button>
            <Button
              asChild
              variant="key"
            >
              <Link href="/dashboard/student">내 학습으로</Link>
            </Button>
          </div>
        </>
      ) : status === 'notfound' ? (
        <>
          <DoneTitle>찾을 수 없어요</DoneTitle>
          <p
            role="alert"
            data-testid="slice3-status"
            className="font-body2-normal text-gray-9"
          >
            없는 주문이거나 내 주문이 아니에요. 남의 주문은 있는지도 알려 주지
            않아요.
          </p>
          <Button
            asChild
            variant="key"
          >
            <Link href="/dashboard/student">내 학습으로</Link>
          </Button>
        </>
      ) : status === 'error' ? (
        <>
          <DoneTitle>결제 확인이 끝나지 않았어요</DoneTitle>
          <span
            role="status"
            data-testid="slice3-status"
            className="font-caption-heading text-gray-9 bg-gray-2 rounded-pill px-button-chip-x min-h-control-sm inline-flex items-center"
          >
            다시 결제하지 말고 주문 내역을 먼저 확인해 주세요
          </span>
          <div className="gap-content-gap flex flex-wrap justify-center">
            <Button
              variant="outlined"
              onClick={recheck}
              disabled={rechecking}
            >
              다시 확인
            </Button>
            <Button
              variant="outlined"
              asChild
            >
              <Link href="/mypage">주문 내역 보기</Link>
            </Button>
            <Button
              asChild
              variant="key"
            >
              <Link href="/dashboard/student">내 학습으로</Link>
            </Button>
          </div>
        </>
      ) : type === 'ebook' ? (
        <>
          <DoneTitle>이론편이 내 서재에 들어왔어요</DoneTitle>
          <ReceiptCard
            src={ODOK_ASSETS.illust.ebookHero}
            alt="전자책 표지"
            name="당신은 1등급을 원하지 않는다 · 이론편"
            meta={receiptMeta}
          />
          <NextCard
            icon="file"
            title="이론편 PDF"
            meta="PDF 파일은 준비 중이에요 · 본문은 내 서재에서 읽어요"
            onAction={startEbookPdfDownload}
            action="이론편 PDF 내려받기"
          />
          <GhostLink href="/library">내 서재 가기</GhostLink>
        </>
      ) : (
        <>
          <DoneTitle>
            {program?.status === 'ACTIVE'
              ? '58일 프로그램이 시작됐어요'
              : '58일 자리를 잡았어요'}
          </DoneTitle>
          <ReceiptCard
            src={ODOK_ASSETS.illust.studyRoom}
            alt="58일 프로그램"
            name={program?.courseTitle ?? '58일 프로그램'}
            meta={receiptMeta}
          />
          <Steps
            steps={[
              { label: '결제', done: true },
              {
                label: '선생님 판단 · 함께해요',
                done: program?.status === 'ACTIVE',
                current: program?.status !== 'ACTIVE',
              },
              {
                label:
                  program?.status === 'ACTIVE'
                    ? `${dayNo}일차 열림`
                    : '선생님이 확인하면 1일차가 열려요',
                done: false,
                current: program?.status === 'ACTIVE',
              },
            ]}
          />
          <NextCard
            icon="target"
            title={`${dayNo}일차 오늘 할 일`}
            meta="영상 · 개념노트 · 유형 연습"
            // FDD PY2: ACTIVE 는 오늘 할 일(내 학습), 확인 전(PENDING_TEACHER)은 사전과제 안내가 있는 진행표에 머문다.
            href={
              program?.status === 'ACTIVE'
                ? '/dashboard/student'
                : '/dashboard/student/program'
            }
            action={`${dayNo}일차 보기`}
          />
          <ChipLink href="/library">내 서재 보기</ChipLink>
        </>
      )}
    </main>
  );
};
