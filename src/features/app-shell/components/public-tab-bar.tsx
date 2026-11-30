'use client';

import { buildPublicTabs } from '../model/public-frame';
import { AppTabBar } from './app-tab-bar';

/** 비회원 공개 화면의 1023 이하 하단 탭(홈·커뮤니티·전자책·레벨 테스트·로그인). FDD §19.5. */
export const PublicTabBar = () => (
  <AppTabBar
    items={buildPublicTabs()}
    testId="public-tab-bar"
    label="공개 주요 메뉴"
  />
);
