'use client';

import { useCallback } from 'react';

import { repository as courseRepository } from '@/entities/course';
import { isHiddenTestCourse } from '@/features/course/lib/format';

import { slice3Repository } from '../api/slice3.repository';
import { useSlice3Resource } from './use-slice3-resource';

export type SalesOffer = {
  courseId: number;
  productId: number;
  price: number;
};

export type SalesOffers = {
  program: SalesOffer | null;
  ebook: SalesOffer | null;
};

const LIST_SIZE = 30;

const pickOffer = (
  courseId: number,
  products: Awaited<ReturnType<typeof courseRepository.getCourseProducts>>,
  planType: 'MANAGED' | 'SELF_PACED'
): SalesOffer | null => {
  const matched = products.filter((product) => product.planType === planType);
  const product = matched.find((item) => item.best) ?? matched[0];
  return product
    ? { courseId, productId: product.productId, price: product.price }
    : null;
};

const offerOf = async (
  courseId: number | null | undefined,
  planType: 'MANAGED' | 'SELF_PACED'
) =>
  courseId
    ? pickOffer(
        courseId,
        await courseRepository.getCourseProducts(courseId),
        planType
      )
    : null;

/**
 * 판매 중인 58일 프로그램(MANAGED)과 전자책(SELF_PACED) 상품을 찾는다.
 * 1순위 공개 카탈로그(GET /api/public/catalog, FDD NB-15)가 알려 주는 강의 id 로 상품 구성을 읽는다.
 * 카탈로그가 아직 없거나 비어 있으면 공개 강의 목록의 상품 구성(planType)으로 가린다(강의 값이 0 이어도 상품 값을 본다).
 * 못 찾으면 null — 화면은 이때 판매 안내 화면으로 보낸다(죽은 버튼을 만들지 않는다).
 */
export const loadSalesOffers = async (): Promise<SalesOffers> => {
  const catalog = await slice3Repository.publicCatalog();
  // 두 상품의 구성은 서로 기다릴 이유가 없다. 차례로 부르면 느린 서버에서 '불러오는 중'이 두 배로 길어진다(12-19 결제 멈춤).
  const [program, ebook] = await Promise.all([
    offerOf(catalog?.program58CourseId, 'MANAGED'),
    offerOf(catalog?.ebookCourseId, 'SELF_PACED'),
  ]);
  const offers: SalesOffers = { program, ebook };
  if (offers.program && offers.ebook) return offers;
  const page = await courseRepository.getCourses(0, LIST_SIZE);
  const courses = page.content
    .filter((course) => !isHiddenTestCourse(course.title))
    .sort(
      (a, b) =>
        Number(b.title.includes('58일')) - Number(a.title.includes('58일'))
    );
  for (const course of courses) {
    if (offers.program && offers.ebook) break;
    const products = await courseRepository.getCourseProducts(course.courseId);
    offers.program ??= pickOffer(course.courseId, products, 'MANAGED');
    offers.ebook ??= pickOffer(course.courseId, products, 'SELF_PACED');
  }
  return offers;
};

export const useSalesOffers = (enabled = true) => {
  const load = useCallback(
    () => (enabled ? loadSalesOffers() : Promise.resolve(null)),
    [enabled]
  );
  return useSlice3Resource<SalesOffers | null>(load);
};

export const checkoutHref = (offer: SalesOffer) =>
  `/checkout?courseId=${offer.courseId}&productId=${offer.productId}`;
