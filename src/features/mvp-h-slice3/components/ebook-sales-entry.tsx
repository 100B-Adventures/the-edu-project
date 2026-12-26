'use client';

import { useEffect } from 'react';

import Link from 'next/link';
import { useRouter } from 'next/navigation';

import { Button } from '@/shared/components/ui/button';

import { slice3Repository } from '../api/slice3.repository';
import { useLevelEntry } from '../hooks/use-level-entry';
import { useSlice3Resource } from '../hooks/use-slice3-resource';
import { Slice3Page, Slice3Status } from './slice3-layout';

/**
 * 공개 '전자책' 진입(시안 home.html:221·247·284 data-go="pub.ebook").
 * 공개 카탈로그가 알려 주는 전자책 강의의 판매 상세(/courses/:id)로 바로 보낸다.
 * 카탈로그에 전자책이 없으면(id null · 조회 실패) 다른 강의를 대신 고르지 않고,
 * 서재 미리보기로 가는 길과 함께 이유를 보여 준다.
 */
export const EbookSalesEntry = () => {
  const router = useRouter();
  const catalog = useSlice3Resource(slice3Repository.publicCatalog);
  const courseId = catalog.data?.ebookCourseId ?? null;
  const { state, retry } = useLevelEntry();

  useEffect(() => {
    if (courseId !== null) router.replace(`/courses/${courseId}`);
  }, [courseId, router]);

  const settled = !catalog.loading;
  const sessionFailed = state === 'session-error';
  const levelFailed = state === 'error' || sessionFailed;
  const reload = () => {
    if (catalog.error) void catalog.reload();
    if (levelFailed) retry();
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
              catalog.error
                ? '불러오지 못했어요 · 다시'
                : '전자책 판매를 준비하고 있어요'
            }
            description={
              state === 'session-error'
                ? '세션 정보를 불러오는 데 실패했습니다.'
                : state === 'teacher'
                  ? '학생 화면이에요'
                  : state === 'one'
                    ? '1:1 수업은 홈에서 이어 가세요.'
                    : '지금은 서재에서 미리보기 두 장을 읽을 수 있어요.'
            }
          />
          <div className="gap-content-gap flex flex-wrap">
            <Button
              asChild
              size="cta"
            >
              {state === 'teacher' ? (
                <Link href="/dashboard/teacher">학생 현황으로</Link>
              ) : state === 'one' ? (
                <Link href="/dashboard">홈으로</Link>
              ) : (
                <Link href="/library">서재 미리보기</Link>
              )}
            </Button>
            {state === 'level' && (
              <Button
                asChild
                variant="outlined"
                size="cta"
              >
                <Link href="/level">레벨 테스트 받기</Link>
              </Button>
            )}
            {(catalog.error || levelFailed) && (
              <Button
                variant="outlined"
                size="cta"
                onClick={reload}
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
