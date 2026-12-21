'use client';

import Link from 'next/link';

import { PageLayout } from '@/layout';
import { PRIVATE } from '@/shared/constants/route';

import { useAdminDashboardCounts } from '../hooks/use-admin-operations';
import { ADMIN_MENU } from './admin-menu';

type Card = {
  id: string;
  label: string;
  unit: string;
  value: number | null;
  loading: boolean;
  failed: boolean;
  href: string;
};

/** 대기 목록은 서버가 한 번에 주는 만큼만 센다. 그대로 숫자로 보여 준다. */
const valueText = (card: Card) => {
  if (card.failed) return '불러오지 못함';
  if (card.loading || card.value === null) return '…';
  return `${card.value.toLocaleString()}${card.unit}`;
};

/**
 * /admin 첫 화면. 이미 있는 관리자 API 의 숫자만 카드로 보이고, 카드를 누르면 그 처리 화면으로 간다.
 * (활성 학생·결제 숫자는 관리자 API 가 없어 만들지 않았다.)
 */
export const AdminDashboard = () => {
  const { today, declarations, reports, consultations } =
    useAdminDashboardCounts();

  const cards: Card[] = [
    {
      id: 'new-members',
      label: '최근 24시간 가입',
      unit: '명',
      value: today.data?.newMemberCount ?? null,
      loading: today.isPending,
      failed: today.isError,
      href: PRIVATE.ADMIN.MEMBERS.LIST,
    },
    {
      id: 'total-members',
      label: '전체 회원',
      unit: '명',
      value: today.data?.totalMemberCount ?? null,
      loading: today.isPending,
      failed: today.isError,
      href: PRIVATE.ADMIN.MEMBERS.LIST,
    },
    {
      id: 'today-consultations',
      label: '최근 24시간 상담',
      unit: '건',
      value: today.data?.consultationCount ?? null,
      loading: today.isPending,
      failed: today.isError,
      href: PRIVATE.ADMIN.CONSULTATIONS,
    },
    {
      id: 'waiting-consultations',
      label: '답을 기다리는 상담',
      unit: '건',
      value: consultations.data?.statusCounts?.RECEIVED ?? null,
      loading: consultations.isPending,
      failed: consultations.isError,
      href: PRIVATE.ADMIN.CONSULTATIONS,
    },
    {
      id: 'open-reports',
      label: '처리 대기 신고',
      unit: '건',
      value: reports.data?.length ?? null,
      loading: reports.isPending,
      failed: reports.isError,
      href: PRIVATE.ADMIN.CONSULTATIONS,
    },
    {
      id: 'pending-declarations',
      label: '승인 대기 자기선언',
      unit: '건',
      value: declarations.data?.length ?? null,
      loading: declarations.isPending,
      failed: declarations.isError,
      href: PRIVATE.ADMIN.DECLARATIONS,
    },
    {
      id: 'active-rooms',
      label: '운영 중인 수업',
      unit: '개',
      value: today.data?.activeStudyRoomCount ?? null,
      loading: today.isPending,
      failed: today.isError,
      href: PRIVATE.ADMIN.STUDY_ROOMS,
    },
  ];

  return (
    <PageLayout
      width="fluid"
      data-testid="admin-dashboard"
    >
      <h1 className="mb-1 text-xl font-extrabold">관리자 홈</h1>
      <p className="text-gray-8 mb-4 text-xs">
        오늘 확인할 숫자입니다. 카드를 누르면 처리 화면으로 갑니다.
      </p>
      <ul className="gap-block-gap mb-6 grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
        {cards.map((card) => (
          <li key={card.id}>
            <Link
              href={card.href}
              data-testid={`admin-card-${card.id}`}
              className="border-gray-3 hover:border-orange-5 flex min-h-24 flex-col justify-between rounded-xl border bg-white p-4"
            >
              <span className="text-gray-8 text-xs font-bold">
                {card.label}
              </span>
              <span
                className="text-gray-12 mt-2 text-xl font-extrabold tabular-nums"
                data-testid={`admin-card-${card.id}-value`}
              >
                {valueText(card)}
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <h2 className="mb-2 text-sm font-extrabold">바로가기</h2>
      <ul className="gap-block-gap grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
        {ADMIN_MENU.map(({ label, href }) => (
          <li key={href}>
            <Link
              href={href}
              data-testid="admin-shortcut"
              className="border-gray-3 text-gray-11 hover:border-orange-5 flex min-h-11 items-center rounded-xl border bg-white px-4 text-xs font-bold"
            >
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </PageLayout>
  );
};
