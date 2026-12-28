'use client';

import { useState } from 'react';

import CareerSection from '@/features/profile/components/teacher/career-section';
import { useTeacherProfileCareers } from '@/features/profile/hooks/teacher/use-profile-careers';
import { useTeacherProfileDescription } from '@/features/profile/hooks/teacher/use-profile-description';
import { TextViewer, parseEditorContent } from '@/shared/components/editor';
import { Button } from '@/shared/components/ui';
import { cn } from '@/shared/lib';

const TABS = [
  { id: 'guide', label: '수업 안내' },
  { id: 'info', label: '선생님 정보' },
  { id: 'career', label: '경력' },
  { id: 'terms', label: '수업 신청 조건' },
] as const;
type TabId = (typeof TABS)[number]['id'];

const PANEL =
  'border-line-line1 rounded-odok-profile-panel p-odok-profile-panel-mobile shell:p-odok-profile-panel flex flex-col gap-4 border bg-white';

const PANEL_HEADING = 'text-odok-profile-section text-text-main font-extrabold';

const METHOD = [
  ['1 · 개념노트', '개념을 자기 말과 그림으로 다시 씁니다.'],
  ['2 · 풀이노트', '선택한 풀이와 막힌 지점을 남깁니다.'],
  ['3 · 선생님 핀', '매일 본 노트에 다음 수정 지점을 핀으로 꽂습니다.'],
] as const;

const FIT = [
  '학원·인강을 듣지만 혼자 풀 때 시작을 못 하는 학생',
  '오답은 쌓이는데 같은 실수를 되풀이하는 학생',
  '성적표뿐 아니라 공부 과정을 선생님에게 보여주고 싶은 학생',
] as const;

const VERIFIED_INFO = [
  [
    '활동 지표',
    '스터디룸·수업노트·학생·질문 수는 오독공에 실제로 기록된 값만 보여 드려요.',
  ],
  [
    '학력·경력',
    '등록된 정보는 경력 탭에서 확인할 수 있어요. 등록되지 않은 내용은 만들지 않아요.',
  ],
  ['공개 원칙', '별점·후기·성사 건수는 검증된 원본이 있을 때만 표시합니다.'],
] as const;

const Empty = ({ children }: { children: string }) => (
  <p className="font-body2-normal text-gray-9">{children}</p>
);

const InfoPanel = ({ teacherId }: { teacherId: number }) => {
  const description = useTeacherProfileDescription(teacherId);
  const content = description.data?.resolvedDescription.content;
  return (
    <section
      aria-label="선생님 정보"
      className={PANEL}
    >
      <h2 className={PANEL_HEADING}>선생님 정보</h2>
      {description.isLoading ? (
        <Empty>불러오는 중이에요</Empty>
      ) : content ? (
        <TextViewer value={parseEditorContent(content)} />
      ) : (
        <Empty>
          등록된 소개가 아직 없어요. 내 정보에서 소개를 써 두면 여기에 나와요.
        </Empty>
      )}
    </section>
  );
};

const CareerPanel = ({ teacherId }: { teacherId: number }) => {
  const careers = useTeacherProfileCareers(teacherId);
  return (
    <section
      aria-label="경력"
      className={PANEL}
    >
      <h2 className={PANEL_HEADING}>경력</h2>
      {careers.isLoading ? (
        <Empty>불러오는 중이에요</Empty>
      ) : careers.data && careers.data.length > 0 ? (
        <CareerSection careers={careers.data} />
      ) : (
        <Empty>
          검증된 학력·경력을 등록하면 학생에게 보이는 프로필에 나와요.
        </Empty>
      )}
    </section>
  );
};

/**
 * 시안 t-profile.html 위 탭 넷(수업 안내 · 선생님 정보 · 경력 · 수업 신청 조건, A192).
 * 시안은 눌려도 반응이 없지만 눌리면 그 칸이 바뀌게 만든다. 값이 없는 칸은 지어내지 않고 빈 안내를 쓴다.
 */
export const TeacherProfileTabs = ({
  teacherId,
  aside,
}: {
  teacherId: number | null;
  /** 1024 이상에서 본문 오른쪽 320 칸(시안 .grid), 아래에서는 본문 밑. */
  aside?: React.ReactNode;
}) => {
  const [tab, setTab] = useState<TabId>('guide');
  return (
    // 시안 t-profile.html .grid: 탭 줄과 본문 사이 24px.
    <div
      data-testid="teacher-profile-tabs"
      className="flex flex-col gap-6"
    >
      <div
        role="tablist"
        aria-label="프로필 상세"
        // 1023 이하는 시안처럼 높이 64 흰 띠이고, 내려 읽는 동안 윗막대 아래에 붙는다.
        className="border-line-line2 max-shell:sticky max-shell:top-odok-topbar-height-mobile max-shell:z-10 max-shell:h-16 max-shell:shrink-0 max-shell:border-t max-shell:bg-white flex gap-6 overflow-x-auto border-b"
      >
        {TABS.map((item) => (
          <Button
            key={item.id}
            type="button"
            variant="unstyled"
            role="tab"
            id={`profile-tab-${item.id}`}
            aria-selected={tab === item.id}
            aria-controls="profile-tabpanel"
            onClick={() => setTab(item.id)}
            className={cn(
              // 시안 .tabs button: 높이 48·가로 안 접힘, 고른 탭은 아래 2px 먹색 밑줄(알약 아님).
              'font-body2-heading -mb-px inline-flex min-h-12 items-center border-b-2 whitespace-nowrap',
              tab === item.id
                ? 'border-gray-12 text-text-main'
                : 'text-gray-10 border-transparent'
            )}
          >
            {item.label}
          </Button>
        ))}
      </div>
      <div className="gap-block-gap shell:grid-split-teacher-profile grid grid-cols-1 items-start">
        <div
          role="tabpanel"
          id="profile-tabpanel"
          aria-labelledby={`profile-tab-${tab}`}
        >
          {tab === 'guide' && (
            <section
              aria-label="수업 안내"
              className={PANEL}
            >
              <h2 className={PANEL_HEADING}>
                수학을 다시 생각하게 만드는 수업
              </h2>
              <p className="font-body2-normal text-text-main leading-odok-profile">
                공식을 외우는 대신 조건과 개념을 좌표처럼 연결해 자기 언어로
                설명하게 합니다. 답을 빨리 받는 능력보다 생각을 구조화하고 다시
                꺼내 쓰는 힘을 수업의 기준으로 둡니다.
              </p>
              <div className="gap-inline-gap grid md:grid-cols-3">
                {METHOD.map(([title, text]) => (
                  <div
                    key={title}
                    className="bg-orange-1 rounded-card p-card-pad"
                  >
                    <b className="font-body2-heading text-text-main block">
                      {title}
                    </b>
                    <span className="font-body2-normal text-gray-10">
                      {text}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          )}
          {tab === 'guide' && (
            <section
              aria-label="검증된 정보"
              className={cn(PANEL, 'mt-4')}
            >
              <h2 className={PANEL_HEADING}>검증된 정보</h2>
              <dl className="grid gap-2">
                {VERIFIED_INFO.map(([term, description]) => (
                  <div
                    key={term}
                    className="border-line-line1 grid-profile-proof grid gap-3 border-t py-3"
                  >
                    <dt className="font-label-heading text-text-main">
                      {term}
                    </dt>
                    <dd className="font-body2-normal text-gray-10">
                      {description}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          )}
          {tab === 'guide' && (
            <section
              aria-label="이런 학생과 잘 맞아요"
              className={cn(PANEL, 'mt-4')}
            >
              <h2 className={PANEL_HEADING}>이런 학생과 잘 맞아요</h2>
              <ul className="font-body2-normal text-text-main list-disc pl-5">
                {FIT.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </section>
          )}
          {tab === 'info' &&
            (teacherId ? (
              <InfoPanel teacherId={teacherId} />
            ) : (
              <section
                aria-label="선생님 정보"
                className={PANEL}
              >
                <h2 className={PANEL_HEADING}>선생님 정보</h2>
                <Empty>등록된 소개가 아직 없어요.</Empty>
              </section>
            ))}
          {tab === 'career' &&
            (teacherId ? (
              <CareerPanel teacherId={teacherId} />
            ) : (
              <section
                aria-label="경력"
                className={PANEL}
              >
                <h2 className={PANEL_HEADING}>경력</h2>
                <Empty>
                  검증된 학력·경력을 등록하면 학생에게 보이는 프로필에 나와요.
                </Empty>
              </section>
            ))}
          {tab === 'terms' && (
            <section
              aria-label="수업 신청 조건"
              className={PANEL}
            >
              <h2 className={PANEL_HEADING}>수업 신청 조건</h2>
              <ul className="font-body2-normal text-text-main list-disc pl-5">
                <li>
                  학생은 학년을 적고 신청서를 보내요. 수업 요일은 적지 않아도
                  돼요.
                </li>
                <li>
                  선생님이 신청서를 확인하고 승인하면 1:1 스터디룸이 열려요.
                </li>
                <li>
                  지금 수업하고 있는 학생은 초대 링크로 신청 없이 들어올 수
                  있어요.
                </li>
              </ul>
            </section>
          )}
        </div>
        {aside}
      </div>
    </div>
  );
};
