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
  useOfficeSummaryQuery,
  useRoomLecturesQuery,
} from '@/features/app-shell/hooks/use-shell-queries';
import { StudyNotesList } from '@/features/study-notes/components/list';
import { StudyNoteSearchFilterBar } from '@/features/study-notes/components/search-filter-bar';
import { StudyNoteGroupContext } from '@/features/study-notes/contexts/study-note-group.context';
import {
  useGetStudentNotesByGroup,
  useGetStudentNotesList,
  useGetTeacherNotesByGroup,
  useGetTeacherNotesList,
} from '@/features/study-notes/hooks';
import {
  StudyNoteGroupPageable,
  StudyNoteLimit,
  StudyNoteSortKey,
} from '@/features/study-notes/model';
import { StudyRoomDetailLayout } from '@/features/study-rooms/components/common/layout';
import { LectureList } from '@/features/study-rooms/components/office/lecture-list';
import { MiniSpinner } from '@/shared/components/loading';
import { useRole } from '@/shared/hooks/use-role';

export default function StudyNotePage() {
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
  const [sort, setSort] = useState<StudyNoteSortKey>('LATEST_EDITED');
  const [limit, setLimit] = useState<StudyNoteLimit>(20);

  const { role } = useRole();
  const { id } = useParams();
  const studyRoomId = Number(id);

  // 머리 카드가 강의가 있다고 한 방에서만 목록을 부른다(강의가 없는 방은 시안의 빈 상태를 쓴다).
  const summaryQuery = useOfficeSummaryQuery(studyRoomId);
  const summary = summaryQuery.data;
  const hasRecordedLectures = (summary?.recordedLectureCount ?? 0) > 0;
  const lecturesQuery = useRoomLecturesQuery(
    studyRoomId,
    hasRecordedLectures
  );
  const lectures = lecturesQuery.data ?? [];
  const lectureStatus = !summary
    ? 'loading'
    : !hasRecordedLectures
      ? 'empty'
      : lecturesQuery.isError
        ? 'error'
        : lecturesQuery.isPending
          ? 'loading'
          : lectures.length === 0
            ? 'empty'
            : 'ready';

  const pageable: StudyNoteGroupPageable = {
    page: currentPage - 1,
    size: limit,
    sortKey: sort,
  };

  const isGroupSelected = selectedGroupId !== 'all';
  const teachingNoteGroupId = isGroupSelected ? Number(selectedGroupId) : 0;

  const teacherListQuery = useGetTeacherNotesList({
    studyRoomId,
    pageable,
    keyword: search,
    enabled: !isGroupSelected && role === 'ROLE_TEACHER',
  });

  const studentListQuery = useGetStudentNotesList({
    studyRoomId,
    pageable,
    keyword: search,
    enabled: !isGroupSelected && role === 'ROLE_STUDENT',
  });

  const teacherByGroupQuery = useGetTeacherNotesByGroup({
    studyRoomId,
    teachingNoteGroupId,
    pageable,
    keyword: search,
    enabled: isGroupSelected && role === 'ROLE_TEACHER',
  });

  const studentByGroupQuery = useGetStudentNotesByGroup({
    studyRoomId,
    teachingNoteGroupId,
    pageable,
    keyword: search,
    enabled: isGroupSelected && role === 'ROLE_STUDENT',
  });

  const currentQuery =
    selectedGroupId === 'all'
      ? role === 'ROLE_TEACHER'
        ? teacherListQuery
        : studentListQuery
      : role === 'ROLE_TEACHER'
        ? teacherByGroupQuery
        : studentByGroupQuery;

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

  const handleSortChange = (value: StudyNoteSortKey) => {
    setSort(value);
    setPage(1, { replace: true });
  };

  const handleLimitChange = (value: StudyNoteLimit) => {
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
    totalPages: currentQuery.data?.totalPages ?? 1,
    onPageChange: handlePageChange,
  };

  if (!role) {
    return <MiniSpinner />;
  }

  const notesBlock = (
    <StudyRoomDetailLayout
      filter={
        <StudyNoteSearchFilterBar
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
      <StudyNotesList
        data={currentQuery.data?.content ?? []}
        isPending={currentQuery.isPending}
        isError={currentQuery.isError}
        studyRoomId={studyRoomId}
        pageable={pageable}
        keyword={search}
        onRefresh={currentQuery.refetch}
        canManage={role === 'ROLE_TEACHER'}
      />
    </StudyRoomDetailLayout>
  );

  return (
    <div className="gap-block-gap flex flex-col">
      <LectureList
        lectures={lectures}
        status={lectureStatus}
        showProgress={role === 'ROLE_STUDENT'}
        onRetry={() => lecturesQuery.refetch()}
      />
      <section
        aria-labelledby="study-note-heading"
        data-testid="study-note-tools"
        className="gap-content-gap flex min-w-0 flex-col"
      >
        <h2
          id="study-note-heading"
          className="font-headline2-heading text-text-main"
        >
          수업 노트
        </h2>
        {notesBlock}
      </section>
    </div>
  );
}
