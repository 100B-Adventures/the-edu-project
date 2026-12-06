'use client';

import { buildPublicTabs } from '../model/public-frame';
import { AppTabBar } from './app-tab-bar';

/**
 * 공개 화면의 1023 이하 하단 탭(홈·커뮤니티·전자책·레벨 테스트·로그인). FDD §19.5.
 * D-154: 로그인한 학생·선생님이면 마지막 "로그인" 칸이 "내 학습"(학생)·"교무실"(선생님)이 된다.
 */
export const PublicTabBar = ({
  authedRole,
}: {
  authedRole?: 'ROLE_STUDENT' | 'ROLE_TEACHER';
} = {}) => (
  <AppTabBar
    items={buildPublicTabs(undefined, authedRole)}
    testId="public-tab-bar"
    label="공개 주요 메뉴"
  />
);
