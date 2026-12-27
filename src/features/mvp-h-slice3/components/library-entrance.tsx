'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';

import { tutorialRepository } from '@/features/tutorial/api/tutorial.repository';
import { Button } from '@/shared/components/ui/button';
import { showBottomToast } from '@/shared/components/ui/bottom-toast';
import { FileText, Route } from 'lucide-react';

import { startEbookPdfDownload } from '../model/ebook-pdf';

/** 시안 library.html `.lbx`(AC-63j): 이론편 PDF 내려받기 · 앱 쓰는 법 · 실전편 받기. */
export const LibraryEntrance = () => {
  const router = useRouter();
  const openTutorial = async () => {
    try {
      await tutorialRepository.restart();
    } catch {
      /* 이미 열려 있거나 끝나 있어도 내 학습으로 간다 */
    }
    router.push('/dashboard/student');
  };
  return (
    <div
      data-testid="library-entrance"
      className="gap-content-gap my-block-gap flex flex-col"
    >
      <Button
        type="button"
        size="cta"
        data-testid="library-pdf"
        onClick={startEbookPdfDownload}
        className="w-full justify-center gap-2"
      >
        <FileText
          aria-hidden="true"
          className="size-5"
        />
        이론편 PDF 내려받기
      </Button>
      <Button
        variant="unstyled"
        size="none"
        type="button"
        data-testid="library-tutorial"
        onClick={() => void openTutorial()}
        className="border-orange-3 bg-orange-1 rounded-card min-h-control-lg p-content-gap flex items-center gap-3 border text-left"
      >
        <Route
          aria-hidden="true"
          className="text-orange-9 size-5 shrink-0"
        />
        <span>
          <b className="font-body2-heading text-text-main block">앱 쓰는 법</b>
          <small className="font-caption-normal text-gray-9">
            7단계 · 내 화면 위에서 따라 해요
          </small>
        </span>
      </Button>
      <Link
        href="/ebook"
        className="font-caption-normal text-gray-9 min-h-touch-min flex items-center underline"
      >
        실전편 메일을 못 받았나요? 실전편 받기
      </Link>
    </div>
  );
};

const inviteLink = () =>
  `${window.location.origin}/level?utm_source=invite&utm_medium=library`;

/** 시안 library.html `.inv`: 친구와 같이 쓰기. 혜택 숫자는 정해지지 않았다(미정). */
export const LibraryInvite = () => {
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(inviteLink());
      showBottomToast('초대 링크를 복사했어요');
    } catch {
      showBottomToast('복사하지 못했어요. 주소창의 링크를 직접 복사해 주세요');
    }
  };
  return (
    <section
      aria-label="친구와 같이 쓰기"
      data-testid="library-invite"
      className="border-line-line1 rounded-card p-card-pad gap-block-gap bg-odok-invite mt-section-gap @container border"
    >
      {/* 시안처럼 1024 부터 두 칸. 다만 1024 는 목차 칸 때문에 카드가 좁아(424) 단추가 넘치므로 카드 안쪽 512 부터다. */}
      <div className="gap-block-gap grid shell:@lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <div>
          <span className="font-caption-heading text-orange-9 rounded-pill border-orange-3 inline-block border bg-white px-2">
            같이의 가치
          </span>
          <h2 className="font-headline2-heading text-text-main my-content-gap">
            친구와 같이 쓰면 끝까지 가요
          </h2>
          <blockquote className="border-orange-9 font-body1-normal text-text-main border-l-4 pl-3">
            옥시토신은 사람입니다. 혼자 버티지 않아도 됩니다. 친구와 서로 풀이를
            설명해 주고, 선생님께 막힌 줄을 보여 드리십시오.
          </blockquote>
          <small className="font-caption-normal text-gray-9 mt-content-gap block">
            전자책 「당신은 1등급을 원하지 않는다」 v53 · 옥시토신 - 나의
            공부를 누군가에게 보여 주어라
          </small>
        </div>
        <div className="gap-content-gap grid content-start">
          <div className="border-orange-9 rounded-card p-content-gap border-2 border-dashed bg-white">
            <b className="font-body2-heading text-text-main block">
              초대한 나도, 초대받은 친구도
            </b>
            <span className="font-headline2-heading text-orange-9">
              혜택(미정)
            </span>
            <small className="font-caption-normal text-gray-9 block">
              무엇을 얼마나 줄지는 정해지지 않았어요
            </small>
          </div>
          <Button
            type="button"
            size="cta"
            data-testid="library-invite-copy"
            onClick={() => void copy()}
            className="w-full"
          >
            친구 초대 링크 보내기
          </Button>
          <Button
            asChild
            variant="outlined"
            size="cta"
            className="w-full"
          >
            <Link
              data-testid="library-invite-declare"
              href="/declarations/new"
            >
              다 쓴 다짐을 자기선언으로 올리기
            </Link>
          </Button>
        </div>
      </div>
    </section>
  );
};
