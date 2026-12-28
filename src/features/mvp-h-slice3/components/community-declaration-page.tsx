'use client';

import { useEffect, useState } from 'react';

import Link from 'next/link';
import { useRouter } from 'next/navigation';

import { useShellSub } from '@/features/app-shell/model/shell-sub';
import { useSession } from '@/providers/session/session-context';
import { Button } from '@/shared/components/ui/button';

import type { DeclarationKind } from '../model/types';
import { DeclarationComposer } from './declaration/declaration-composer';
import { DeclarationList } from './declaration/declaration-list';
import { DECLARE_LOGIN_HREF } from './declaration/declaration-login-sheet';
import { DeclarationTabs } from './declaration/declaration-tabs';
import { Slice3Page } from './slice3-layout';

/** 자기선언: 왼쪽 목록 + 오른쪽 올리기 카드 2단(시안 declare.html). 조립만 한다. */
export const DeclarationPage = () => {
  const router = useRouter();
  // 시안 declare.html: 상단 바 제목 '커뮤니티', 부제 '자기선언'(두 줄).
  useShellSub('자기선언');
  const { status } = useSession();
  const guest = status === 'unauthenticated';
  const [kind, setKind] = useState<DeclarationKind>('RESOLVE');
  const [refreshKey, setRefreshKey] = useState(0);
  // 레벨 테스트 실전편 사진 단계에서 왔으면(M98 ?from=level) 저장 뒤 레벨 테스트로 돌아가는 길을 준다(M99).
  const [fromLevel, setFromLevel] = useState(false);
  useEffect(() => {
    setFromLevel(
      new URLSearchParams(window.location.search).get('from') === 'level'
    );
  }, []);
  const join = (next?: DeclarationKind | null) => {
    if (next) setKind(next);
    if (guest) {
      router.push(DECLARE_LOGIN_HREF);
      return;
    }
    const field = document.getElementById('declaration-body');
    // 쓰기 칸이 화면에 없으면(로그인 전·좁은 폭) 눌러도 아무 일이 없던 결함(6회차 QA D6-08): 쓰기 화면으로 보낸다.
    if (!field) {
      router.push('/declarations/new');
      return;
    }
    field.scrollIntoView?.({ block: 'center' });
    field.focus();
  };

  return (
    <Slice3Page
      width="wide"
      asideRatio="declare"
      hero={
        <>
          <DeclarationTabs />
          <section
            aria-label="사진으로 자기선언 시작"
            data-testid="declare-hero"
            className="from-odok-hero-from to-odok-hero-to rounded-odok-panel gap-block-gap shell:grid shell:min-h-52 shell:grid-cols-[1.2fr_0.8fr] shell:items-center shell:p-7 flex flex-col bg-linear-to-br p-5.5 text-white"
          >
            <div className="min-w-0">
              <small className="font-caption-heading text-white/80">
                사진이 먼저예요
              </small>
              <h2 className="font-headline1-heading shell:text-odok-display mt-1 text-(length:--type-title-size) leading-tight text-white">
                오늘 쓴 패드·종이를
                <br />
                그대로 올려요
              </h2>
              <p className="font-body2-heading mt-2.5 text-white/90">
                한 줄 다짐은 사진 뒤에 붙습니다. 공개 전 이름과 학교는 자동으로
                가려집니다.
              </p>
            </div>
            <Button
              variant="unstyled"
              onClick={() => join()}
              className="border-odok-hero-line font-headline2-heading shell:h-33 h-23 w-full rounded-2xl border-2 border-dashed bg-white/10 text-white"
            >
              + 사진 찍기·올리기
            </Button>
          </section>
        </>
      }
      aside={
        guest ? (
          <aside
            aria-label="가입 안내"
            data-testid="declare-guest"
            className="border-line-line1 rounded-card p-card-pad gap-content-gap flex flex-col border bg-white"
          >
            <h2 className="font-headline2-heading text-text-main">
              내 자기선언 올리기
            </h2>
            <p className="font-body2-heading text-gray-9">
              가입하고 실전편을 쓰면 여기에 올릴 수 있어요.
            </p>
            <Button
              asChild
              size="cta"
              className="w-full"
            >
              <Link href={DECLARE_LOGIN_HREF}>가입하기</Link>
            </Button>
          </aside>
        ) : (
          <DeclarationComposer
            kind={kind}
            onKindChange={setKind}
            onChanged={() => setRefreshKey((key) => key + 1)}
            returnToLevel={fromLevel}
          />
        )
      }
    >
      <div className="min-w-0">
        <section
          aria-label="자기선언 목록"
          data-testid="declare-list"
          className="min-w-0"
        >
          <DeclarationList
            refreshKey={refreshKey}
            onJoin={join}
            signedIn={status === 'authenticated'}
          />
        </section>
      </div>
    </Slice3Page>
  );
};
