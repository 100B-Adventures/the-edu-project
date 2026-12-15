'use client';

import Link from 'next/link';

import { Button } from '@/shared/components/ui/button';
import { Card } from '@/shared/components/ui/card';

import { checkoutHref, useSalesOffers } from '../hooks/use-sales-offers';

/**
 * 미리보기 아래 자물쇠 칸(시안 library.html:91 `.lockbox`): 나머지 장은 전자책에서.
 * '바로 사기'는 판매 중인 전자책 상품이 있으면 결제(checkout)로, 없으면 전자책 판매 안내(/ebook)로 간다.
 */
export const EbookPurchaseBox = () => {
  const offers = useSalesOffers();
  const ebook = offers.data?.ebook ?? null;
  // 상품 조회 중에는 판매 안내(/ebook)가 아니라 결제 화면의 전자책 기본 주소를 가리킨다.
  // 그 화면이 상품을 스스로 찾아 연다(R06: 1.2~3초 동안 /ebook 을 가리켜 그때 누르면 판매 화면으로 가던 문제).
  const buyHref = ebook
    ? checkoutHref(ebook)
    : offers.loading
      ? '/checkout?p=ebook'
      : '/ebook';
  return (
    <Card data-testid="ebook-purchase-box">
      <Card.Header>
        <div>
          <Card.Title>나머지 장은 전자책에서</Card.Title>
          <Card.Description>
            {ebook ? `${ebook.price.toLocaleString('ko-KR')}원 · ` : ''}
            레벨 테스트를 받으면 AI 분석 리포트도 받아요
          </Card.Description>
        </div>
      </Card.Header>
      <Card.Footer className="gap-content-gap flex flex-wrap">
        <Button asChild>
          <Link href="/level">레벨 테스트 받기</Link>
        </Button>
        <Button
          asChild
          variant="outlined"
        >
          <Link href={buyHref}>바로 사기</Link>
        </Button>
      </Card.Footer>
    </Card>
  );
};
