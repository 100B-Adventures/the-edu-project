'use client';

import { useCallback } from 'react';

import Link from 'next/link';

import { slice3Repository } from '@/features/mvp-h-slice3/api/slice3.repository';
import { useSlice3Resource } from '@/features/mvp-h-slice3/hooks/use-slice3-resource';
import type {
  Ebook,
  Program,
} from '@/features/mvp-h-slice3/model/types';
import { Button, StatusBadge } from '@/shared/components/ui';
import { getApiError } from '@/shared/lib/get-api-error';
import { isAxiosError } from 'axios';

type OwnedProducts = {
  ebooks: Ebook[];
  program: Program | null;
};

const PROGRAM_ENROLLMENT_NOT_FOUND = 'PROGRAM_ENROLLMENT_NOT_FOUND';

const loadProgram = async (): Promise<Program | null> => {
  try {
    return await slice3Repository.program();
  } catch (error) {
    if (
      isAxiosError(error) &&
      error.response?.status === 404 &&
      getApiError(error)?.code === PROGRAM_ENROLLMENT_NOT_FOUND
    ) {
      return null;
    }
    throw error;
  }
};

const loadOwnedProducts = async (): Promise<OwnedProducts> => {
  const [ebooks, program] = await Promise.all([
    slice3Repository.library(),
    loadProgram(),
  ]);
  return { ebooks, program };
};

export const StudentOwnedProducts = () => {
  const load = useCallback(() => loadOwnedProducts(), []);
  const products = useSlice3Resource(load);

  if (products.loading) {
    return (
      <div
        className="bg-surface-skeleton-alt h-row-min rounded-row animate-pulse"
        aria-label="상품 정보를 불러오는 중"
      />
    );
  }

  if (products.error || !products.data) {
    return (
      <div className="border-system-warning bg-system-warning-alt rounded-row p-card-pad border">
        <p className="text-system-warning-text text-sm font-bold">
          상품 정보를 불러오지 못했어요.
        </p>
        <Button
          variant="outlined"
          size="xsmall"
          className="mt-content-gap"
          onClick={() => void products.reload()}
        >
          상품 다시 불러오기
        </Button>
      </div>
    );
  }

  if (!products.data.program && products.data.ebooks.length === 0) {
    return (
      <div className="border-gray-3 min-h-row-min flex items-center border-t py-3">
        <span>
          <b className="text-gray-12 block text-sm">이용 중인 상품</b>
          <small className="text-gray-8 text-ui-choice block">
            현재 이용 중인 프로그램이나 전자책이 없어요.
          </small>
        </span>
      </div>
    );
  }

  return (
    <div data-testid="student-owned-products">
      {products.data.program && (
        <ProductLink
          href="/dashboard/student/program"
          title={products.data.program.courseTitle}
          description="58일 프로그램"
          badge="내 프로그램"
        />
      )}
      {products.data.ebooks.map((ebook) => (
        <ProductLink
          key={ebook.ebookId}
          href={`/library/${ebook.ebookId}/chapters/1`}
          title={ebook.title}
          description={`전자책 · 전체 ${ebook.chapterCount}장`}
          badge="내 서재"
        />
      ))}
    </div>
  );
};

const ProductLink = ({
  href,
  title,
  description,
  badge,
}: {
  href: string;
  title: string;
  description: string;
  badge: string;
}) => (
  <Link
    href={href}
    className="border-gray-3 min-h-row-min gap-content-gap flex items-center border-t py-3"
  >
    <span className="min-w-0 flex-1">
      <b className="text-gray-12 block truncate text-sm">{title}</b>
      <small className="text-gray-8 text-ui-choice block">{description}</small>
    </span>
    <StatusBadge
      variant="default"
      label={badge}
    />
  </Link>
);
