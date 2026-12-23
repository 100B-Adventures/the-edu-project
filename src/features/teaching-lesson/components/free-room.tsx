'use client';

import Link from 'next/link';

import { ODOK_ASSETS } from '@/shared/assets/odok-assets';
import { OdokImage } from '@/shared/assets/odok-image';
import { Button } from '@/shared/components/ui';

const LESSON_REQUEST_HREF = '/teachers';

/**
 * 무료 학생 스터디룸(시안 3.1.9 day-room.html free(), PRD AC-89b).
 * "선생님과 공부하는 방은 수업을 신청하면 열려요" 한 줄과 1:1 수업 신청서 쓰기 버튼 하나만 둔다.
 * 3.1.2 의 '선생님에게 묻기' 입력·'선생님이 보낸 것' 칸은 시안에 없어 뺐다(AC-89b 가 80h 를 대체).
 */
export const FreeRoom = () => (
  <div
    className="p-card-pad grid min-h-[calc(100dvh-5.25rem)] place-items-center"
    data-testid="free-room"
  >
    <section
      className="border-line-line1 rounded-section p-card-pad shell:p-7 gap-section-gap grid w-full max-w-[45rem] items-center border bg-white md:grid-cols-[11.25rem_minmax(0,1fr)]"
      data-testid="free-room-sent"
    >
      <OdokImage
        // 시안 day-room.html free(): 검은 둥근 틀 그림(다른 화면의 흰 바탕 그림과 다르다)
        src={ODOK_ASSETS.illust.studyRoomFramed}
        alt="스터디룸 미리보기"
        className="rounded-section h-[9.375rem] w-full object-cover md:h-auto"
      />
      <div className="gap-block-gap flex flex-col">
        <span className="font-body2-normal text-text-main">무료 학생</span>
        <h1 className="font-headline1-heading text-text-main">
          선생님과 공부하는 방은
          <br />
          수업을 신청하면 열려요
        </h1>
        <p
          className="font-body2-normal text-text-sub1"
          data-testid="free-room-empty"
        >
          강의·과제·공지·질문·구성원을 한 화면에서 보고, 내가 낸 풀이에 선생님
          답을 받아요.
        </p>
        <Button
          asChild
          size="cta"
          className="self-start"
        >
          <Link href={LESSON_REQUEST_HREF}>1:1 수업 신청서 쓰기</Link>
        </Button>
      </div>
    </section>
  </div>
);
