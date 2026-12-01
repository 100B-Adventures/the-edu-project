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
          <Link href={ebook ? checkoutHref(ebook) : '/ebook'}>바로 사기</Link>
        </Button>
      </Card.Footer>
    </Card>
  );
};
