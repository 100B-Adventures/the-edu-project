'use client';

import {
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import {
  useParams,
  usePathname,
  useRouter,
  useSearchParams,
} from 'next/navigation';

import {
  HomeworkLimit,
  HomeworkPageable,
  HomeworkSortKey,
} from '@/entities/homework/types';
import { HomeworkSearchFilterBar } from '@/features/homework/components/search-filter-bar';
import { StudentHomeworkList } from '@/features/homework/components/student-homework-list';
import { TeacherHomeworkList } from '@/features/homework/components/teacher-homework-list';
import { useGetStudentHomeworkList } from '@/features/homework/hooks/student/useStudentHomeworkQuries';
import { useGetTeacherHomeworkList } from '@/features/homework/hooks/teacher/useTeacherHomeworkQuries';
import { StudyNoteGroupContext } from '@/features/study-notes/contexts/study-note-group.context';
import { StudyRoomDetailLayout } from '@/features/study-rooms/components/common/layout';
import { HomeworkRows } from '@/features/study-rooms/components/office/homework-rows';
import { Pagination } from '@/shared/components/ui/pagination';
import { useRole } from '@/shared/hooks/use-role';
import { isMvpHShellEnabled } from '@/shared/lib/mvp-h-slice';

export default function HomeworkPage() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const ctx = useContext(StudyNoteGroupContext);
  const selectedGroupId = ctx?.selectedGroupId ?? 'all';
  const prevSelectedGroupId = useRef<number | 'all'>(selectedGroupId);

  const currentPage = useMemo(() => {
    const raw = searchParams.get('page');
    const n = raw == null ? 1 : Number(raw);
    return Number.isFinite(n) && n >= 1 ? n : 1;
  }, [searchParams]);

  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<HomeworkSortKey>('LATEST_EDITED');
  const [limit, setLimit] = useState<HomeworkLimit>(20);

  const { role } = useRole();
  const { id } = useParams();
  const studyRoomId = Number(id);

  const pageable: HomeworkPageable = {
    page: currentPage - 1,
    size: limit,
    sortKey: sort,
    keyword: search || undefined,
  };

  // 역할에 맞는 목록만 부른다. 둘 다 부르면 선생님은 학생 API 에서 403 을 받는다(S14 회귀 관찰).
  const teacherListQuery = useGetTeacherHomeworkList(
    studyRoomId,
    pageable,
    role === 'ROLE_TEACHER'
  );
  const studentListQuery = useGetStudentHomeworkList(
    studyRoomId,
    pageable,
    role !== undefined && role !== 'ROLE_TEACHER'
  );

  const activeQuery =
    role === 'ROLE_TEACHER' ? teacherListQuery : studentListQuery;
  const isPending = activeQuery.isPending;

  const homeworks =
    role === 'ROLE_TEACHER' ? teacherListQuery.data : studentListQuery.data;

  const setPage = useCallback(
    (page: number, { replace = false }: { replace?: boolean } = {}) => {
      const next = new URLSearchParams(searchParams.toString());
      next.set('page', String(page));

      const href = `${pathname}?${next.toString()}`;
      if (replace) router.replace(href);
      else router.push(href);
    },
    [pathname, searchParams, router]
  );

  const replacePage = useCallback(
    (page: number) => {
      const next = new URLSearchParams(searchParams.toString());
      next.set('page', String(page));
      router.replace(`${pathname}?${next.toString()}`);
    },
    [pathname, searchParams, router]
  );

  const handlePageChange = (page: number) => setPage(page);

  const handleSearch = (value: string) => {
    setSearch(value);
    setPage(1, { replace: true });
  };

  const handleSortChange = (value: HomeworkSortKey) => {
    setSort(value);
    setPage(1, { replace: true });
  };

  const handleLimitChange = (value: HomeworkLimit) => {
    setLimit(value);
    setPage(1, { replace: true });
  };

  useEffect(() => {
    if (prevSelectedGroupId.current !== selectedGroupId) {
      prevSelectedGroupId.current = selectedGroupId;
      replacePage(1);
    }
  }, [selectedGroupId, replacePage]);

  const page = {
    page: currentPage,
    totalPages: homeworks?.totalPages ?? 1,
    onPageChange: handlePageChange,
  };

  // 교무실 틀(OfficeFrame)이 켜지면 시안 t-room.html 과제 행 목록. 검색·정렬 줄은 시안에 없어 두지 않는다(쪽 이동은 둔다).
  if (
    isMvpHShellEnabled() &&
    (role === 'ROLE_TEACHER' || role === 'ROLE_STUDENT')
  ) {
    return (
      <div className="gap-block-gap flex flex-col">
        {role === 'ROLE_TEACHER' ? (
          <HomeworkRows
            role="teacher"
            studyRoomId={studyRoomId}
            items={teacherListQuery.data?.content ?? []}
            isPending={isPending}
            onRefresh={teacherListQuery.refetch}
          />
        ) : (
          <HomeworkRows
            role="student"
            studyRoomId={studyRoomId}
            items={studentListQuery.data?.content ?? []}
            isPending={isPending}
          />
        )}
        {page.totalPages > 1 && (
          <div className="flex justify-center">
            <Pagination {...page} />
          </div>
        )}
      </div>
    );
  }

  return (
    <StudyRoomDetailLayout
      filter={
        <HomeworkSearchFilterBar
          search={search}
          sort={sort}
          limit={limit}
          onSearch={handleSearch}
          onSortChange={handleSortChange}
          onLimitChange={handleLimitChange}
        />
      }
      page={page}
    >
      {role === 'ROLE_TEACHER' ? (
        <TeacherHomeworkList
          data={teacherListQuery.data?.content ?? []}
          studyRoomId={studyRoomId}
          pageable={pageable}
          keyword={search}
          onRefresh={teacherListQuery.refetch}
          isPending={isPending}
        />
      ) : (
        <StudentHomeworkList
          data={studentListQuery.data?.content ?? []}
          studyRoomId={studyRoomId}
          isPending={isPending}
        />
      )}
    </StudyRoomDetailLayout>
  );
}
