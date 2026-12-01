'use client';

import { useCallback } from 'react';

import { repository as courseRepository } from '@/entities/course';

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

/**
 * 판매 중인 58일 프로그램(MANAGED)과 전자책(SELF_PACED) 상품을 공개 목록에서 찾는다.
 * 백엔드가 "이 상품이 프로그램/전자책이다"를 따로 알려 주지 않아, 값이 있는 공개 강의의 상품 구성(planType)으로 가린다.
 * 못 찾으면 null — 화면은 이때 판매 안내 화면으로 보낸다(죽은 버튼을 만들지 않는다).
 */
export const loadSalesOffers = async (): Promise<SalesOffers> => {
  const page = await courseRepository.getCourses(0, LIST_SIZE);
  const offers: SalesOffers = { program: null, ebook: null };
  for (const course of page.content) {
    if (offers.program && offers.ebook) break;
    if (!course.price || course.price <= 0) continue;
    const products = await courseRepository.getCourseProducts(course.courseId);
    offers.program ??= pickOffer(course.courseId, products, 'MANAGED');
    offers.ebook ??= pickOffer(course.courseId, products, 'SELF_PACED');
  }
  return offers;
};

export const useSalesOffers = () => {
  const load = useCallback(() => loadSalesOffers(), []);
  return useSlice3Resource(load);
};

export const checkoutHref = (offer: SalesOffer) =>
  `/checkout?courseId=${offer.courseId}&productId=${offer.productId}`;
