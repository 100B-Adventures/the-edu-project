'use client';

import { useState } from 'react';

import { useRouter } from 'next/navigation';

import { Button } from '@/shared/components/ui/button';

import type { DeclarationKind } from '../model/types';
import { DeclarationComposer } from './declaration/declaration-composer';
import { DeclarationList } from './declaration/declaration-list';
import { DeclarationTabs } from './declaration/declaration-tabs';
import { Slice3Page } from './slice3-layout';

/** 자기선언: 왼쪽 목록 + 오른쪽 올리기 카드 2단(시안 declare.html). 조립만 한다. */
export const DeclarationPage = () => {
  const router = useRouter();
  const [kind, setKind] = useState<DeclarationKind>('RESOLVE');
  const [refreshKey, setRefreshKey] = useState(0);
  const join = (next?: DeclarationKind | null) => {
    if (next) setKind(next);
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
      hero={<DeclarationTabs />}
      aside={
        <DeclarationComposer
          kind={kind}
          onKindChange={setKind}
          onChanged={() => setRefreshKey((key) => key + 1)}
        />
      }
    >
      <div className="min-w-0">
        <section
          aria-label="사진으로 자기선언 시작"
          data-testid="declare-hero"
          className="bg-gray-12 rounded-section p-card-pad gap-content-gap mb-block-gap flex flex-col text-white"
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
        <section
          aria-label="자기선언 목록"
          data-testid="declare-list"
          className="min-w-0"
        >
          <DeclarationList
            refreshKey={refreshKey}
            onJoin={join}
          />
        </section>
      </div>
    </Slice3Page>
  );
};
