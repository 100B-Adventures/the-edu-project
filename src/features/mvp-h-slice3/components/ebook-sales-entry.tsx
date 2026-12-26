'use client';

import { useEffect, useState } from 'react';

import Link from 'next/link';
import { useRouter } from 'next/navigation';

import { Button } from '@/shared/components/ui/button';
import { withTimeout } from '@/shared/lib/with-timeout';

import { slice3Repository } from '../api/slice3.repository';
import { RESPONSE_LIMIT_MS, useLevelReload } from '../hooks/use-level-reload';
import { useSlice3Resource } from '../hooks/use-slice3-resource';
import { Slice3Page, Slice3Status } from './slice3-layout';

/** 쿠폰 담기(checkout-pages)와 같은 10초. 넘으면 실패 안내로 보내 링크 없이 기다리지 않게 한다. */
const loadCatalog = () =>
  withTimeout(
    slice3Repository.publicCatalog(),
    RESPONSE_LIMIT_MS,
    '상품 조회 시간 초과'
  );

/**
 * 공개 '전자책' 진입(시안 home.html:221·247·284 data-go="pub.ebook").
 * 공개 카탈로그가 알려 주는 전자책 강의의 판매 상세(/courses/:id)로 바로 보낸다.
 * 카탈로그에 전자책이 없으면(id null · 조회 실패) 다른 강의를 대신 고르지 않고,
 * 서재 미리보기로 가는 길과 함께 이유를 보여 준다.
 */
export const EbookSalesEntry = () => {
  const router = useRouter();
  const catalog = useSlice3Resource(loadCatalog);
  const courseId = catalog.data?.ebookCourseId ?? null;
  const { level, waiting, reload } = useLevelReload();

  useEffect(() => {
    if (courseId !== null) router.replace(`/courses/${courseId}`);
  }, [courseId, router]);

  // 다시 읽는 동안에는 상품 조회가 처음 읽을 때로 돌아간다. 상품은 그 답이 올 때까지만 앞 결과를 둔다.
  const [held, setHeld] = useState<boolean | null>(null);
  const frozen = waiting || catalog.loading ? held : null;
  if (held !== null && frozen === null) setHeld(null);
  // publicCatalog 는 실패해도 던지지 않고 null 을 준다. 상품이 없는 정상 응답은 객체(id null)라 구분된다.
  const catalogFailed =
    frozen ?? (catalog.error || (!catalog.loading && catalog.data === null));
  const settled = frozen !== null || !catalog.loading;
  const sessionFailed = level === 'session-error';
  const levelFailed = level === 'error' || sessionFailed;
  const pressReload = () => {
    setHeld(catalogFailed);
    void reload(catalogFailed ? catalog.reload() : null);
  };
  return (
    <Slice3Page
      title="전자책"
      description="당신은 1등급을 원하지 않는다 · 이론편 + 실전편"
      width="narrow"
    >
      {!settled || courseId !== null ? (
        <Slice3Status
          title="전자책 판매 화면으로 가고 있어요"
          description="잠시만 기다려 주세요."
        />
      ) : (
        <>
          <Slice3Status
            title={
              catalogFailed
                ? '불러오지 못했어요 · 다시'
                : '전자책 판매를 준비하고 있어요'
            }
            description={
              level === 'session-error'
                ? '세션 정보를 불러오는 데 실패했습니다.'
                : level === 'teacher'
                  ? '학생 화면이에요'
                  : level === 'one'
                    ? '1:1 수업은 홈에서 이어 가세요.'
                    : '지금은 서재에서 미리보기 두 장을 읽을 수 있어요.'
            }
          />
          <div className="gap-content-gap flex flex-wrap">
            <Button
              asChild
              size="cta"
            >
              {level === 'teacher' ? (
                <Link href="/dashboard/teacher">학생 현황으로</Link>
              ) : level === 'one' ? (
                <Link href="/dashboard">홈으로</Link>
              ) : (
                <Link href="/library">서재 미리보기</Link>
              )}
            </Button>
            {level === 'level' && (
              <Button
                asChild
                variant="outlined"
                size="cta"
              >
                <Link href="/level">레벨 테스트 받기</Link>
              </Button>
            )}
            {(catalogFailed || levelFailed) && (
              <Button
                variant="outlined"
                size="cta"
                // 전역 모바일 누름 크기 규칙(44px)이 cta 높이를 덮어 옆 버튼보다 낮아진다.
                className="min-h-control-lg!"
                disabled={waiting}
                onClick={pressReload}
              >
                {sessionFailed ? '다시 시도' : '다시 불러오기'}
              </Button>
            )}
          </div>
        </>
      )}
    </Slice3Page>
  );
};
