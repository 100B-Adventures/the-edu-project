'use client';

import { type ReactNode, useEffect, useId, useRef } from 'react';

import Image from 'next/image';

/** 사이드 메뉴와 아래 탭이 없는 가운데 한 칸 화면(시안 3.1.12 _v3112.css .solo·.col). */
export const InviteColumn = ({ children }: { children: ReactNode }) => (
  <main className="shell:justify-center shell:pt-6 shell:pb-30 flex min-h-[calc(100dvh-var(--spacing-header-height))] w-full flex-col items-center bg-white px-5 pt-2 pb-16">
    <div className="shell:gap-6 grid w-full max-w-110 grid-cols-1 gap-4.5 [overflow-wrap:anywhere] break-keep">
      {children}
    </div>
  </main>
);

const TITLE_CLASS =
  'font-headline1-heading shell:font-title-heading text-text-main min-w-0 text-balance [overflow-wrap:anywhere]';

export const InviteTitle = ({ children }: { children: ReactNode }) => (
  <h1 className={TITLE_CLASS}>{children}</h1>
);

/**
 * 그림, 제목, 까닭 한 줄. 아래 단추는 부른 쪽이 붙인다.
 * 누른 결과로 화면이 바뀌면 보던 단추가 사라지므로, 초점을 제목으로 옮겨 낭독기가 읽게 한다.
 */
export const InviteNotice = ({
  image,
  title,
  description,
}: {
  image: string;
  title: string;
  description: ReactNode;
}) => {
  const heading = useRef<HTMLHeadingElement>(null);
  const descriptionId = useId();
  useEffect(() => {
    heading.current?.focus();
  }, [title]);

  return (
    <div className="flex min-w-0 flex-col items-center text-center">
      <Image
        src={image}
        alt=""
        width={180}
        height={180}
        priority
        className="mb-4 size-45 object-contain"
      />
      <h1
        ref={heading}
        tabIndex={-1}
        aria-describedby={description ? descriptionId : undefined}
        className={`${TITLE_CLASS} outline-none`}
      >
        {title}
      </h1>
      {description ? (
        <p
          id={descriptionId}
          className="font-body2-normal text-gray-11 mt-2 text-balance"
        >
          {description}
        </p>
      ) : null}
    </div>
  );
};

/** 참여하면 선생님이 보게 되는 것. 초대장과 초대 가입이 같은 글을 쓴다. */
export const InviteShares = () => (
  <>
    참여하면 선생님이 <b>내 노트와 수업 문제 풀이, 최근 학습 기록</b>을 봐요.
  </>
);

/** 초대장의 큰 단추(시안 .btn.wide, 높이 52). */
export const INVITE_BUTTON_CLASS =
  'h-13 w-full rounded-button px-5 text-base font-bold';
