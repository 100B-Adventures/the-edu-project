'use client';

import { useEffect } from 'react';

import Link from 'next/link';
import { useRouter } from 'next/navigation';

import { Button } from '@/shared/components/ui/button';

import { slice3Repository } from '../api/slice3.repository';
import { useSalesOffers } from '../hooks/use-sales-offers';
import { useSlice3Resource } from '../hooks/use-slice3-resource';
import { Slice3Page, Slice3Status } from './slice3-layout';

/**
 * 공개 '전자책' 진입(시안 home.html:221·247·284 data-go="pub.ebook").
 * 판매 중인 전자책 상품이 있는 강의의 판매 상세(/courses/:id)로 바로 보낸다.
 * 상품이 아직 없으면 서재 미리보기로 가는 길과 함께 이유를 보여 준다.
 */
export const EbookSalesEntry = () => {
  const router = useRouter();
  // 1순위: 공개 카탈로그 한 번이면 전자책 강의를 안다. 상품 구성까지 읽는 긴 조회는 카탈로그에 없을 때만 한다(12-19 '가고 있어요'에 머묾).
  const catalog = useSlice3Resource(slice3Repository.publicCatalog);
  const catalogCourseId = catalog.data?.ebookCourseId ?? null;
  const offers = useSalesOffers(!catalog.loading && catalogCourseId === null);
  const courseId = catalogCourseId ?? offers.data?.ebook?.courseId ?? null;

  useEffect(() => {
    if (courseId !== null) router.replace(`/courses/${courseId}`);
  }, [courseId, router]);

  const settled = !catalog.loading && (catalogCourseId !== null || !offers.loading);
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
              offers.error
                ? '판매 정보를 불러오지 못했어요'
                : '전자책 판매를 준비하고 있어요'
            }
            description="지금은 서재에서 미리보기 두 장을 읽을 수 있어요."
          />
          <div className="gap-content-gap flex flex-wrap">
            <Button
              asChild
              size="cta"
            >
              <Link href="/library">서재 미리보기</Link>
            </Button>
            <Button
              asChild
              variant="outlined"
              size="cta"
            >
              <Link href="/level">레벨 테스트 받기</Link>
            </Button>
          </div>
        </>
      )}
    </Slice3Page>
  );
};
