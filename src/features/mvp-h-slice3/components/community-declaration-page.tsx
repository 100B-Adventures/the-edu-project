'use client';

import { useState } from 'react';

import Link from 'next/link';
import { useRouter } from 'next/navigation';

import { useSession } from '@/providers/session/session-context';
import { Button } from '@/shared/components/ui/button';

import type { DeclarationKind } from '../model/types';
import { DeclarationComposer } from './declaration/declaration-composer';
import { DECLARE_LOGIN_HREF } from './declaration/declaration-login-sheet';
import { DeclarationList } from './declaration/declaration-list';
import { DeclarationTabs } from './declaration/declaration-tabs';
import { Slice3Page } from './slice3-layout';

/** 자기선언: 왼쪽 목록 + 오른쪽 올리기 카드 2단(시안 declare.html). 조립만 한다. */
export const DeclarationPage = () => {
  const router = useRouter();
  const { status } = useSession();
  const guest = status === 'unauthenticated';
  const [kind, setKind] = useState<DeclarationKind>('RESOLVE');
  const [refreshKey, setRefreshKey] = useState(0);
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
            className="bg-gray-12 rounded-section p-card-pad gap-content-gap shell:grid shell:grid-cols-[1.2fr_0.8fr] shell:items-stretch flex flex-col text-white"
          >
            <div className="min-w-0">
              <small className="font-caption-heading text-white/80">
                사진이 먼저예요
              </small>
              <h2 className="font-headline1-heading text-white">
                오늘 쓴 패드·종이를 그대로 올려요
              </h2>
              <p className="font-body2-normal text-white/80">
                한 줄 다짐은 사진 뒤에 붙어요. 공개 전 이름과 학교는 가려져요.
              </p>
            </div>
            <Button
              variant="unstyled"
              onClick={() => join()}
              className="rounded-card min-h-touch-min font-body1-heading w-full border-2 border-dashed border-white/60 text-white"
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
            <p className="font-body2-heading text-text-main">
              가입하고 실전편을 쓰면 여기에 올릴 수 있어요.
            </p>
            <Button asChild>
              <Link href={DECLARE_LOGIN_HREF}>가입하기</Link>
            </Button>
          </aside>
        ) : (
          <DeclarationComposer
            kind={kind}
            onKindChange={setKind}
            onChanged={() => setRefreshKey((key) => key + 1)}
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
