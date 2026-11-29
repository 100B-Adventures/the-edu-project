'use client';

import { type ReactNode, useEffect, useMemo, useState } from 'react';

import {
  type ConnectListItemDTO,
  type ConnectListPageDTO,
  type ConnectListPayload,
  type ConnectSearchMemberDTO,
  connectionKeys,
  repository,
} from '@/entities/connect';
import {
  useAcceptConnection,
  useConnectionList,
  useCreateConnection,
  useDeleteConnection,
  useReceivedConnectionList,
  useRejectConnection,
  useSearchConnectionMembers,
  useSentConnectionList,
} from '@/features/dashboard/connect/hooks/use-connection';
import { ConfirmDialog } from '@/shared/components/dialog';
import { Button, Input } from '@/shared/components/ui';
import { useMemberStore } from '@/store';
import { useQueries } from '@tanstack/react-query';

const LIST_SIZE = 50;

type ManagedRole = 'ROLE_STUDENT' | 'ROLE_PARENT';
type PageQueryResult = ReturnType<typeof useConnectionList>;
type PageKeyFactory = (query: ConnectListPayload) => readonly unknown[];
type PageFetcher = (query: ConnectListPayload) => Promise<ConnectListPageDTO>;

const normalizePage = (page: number, totalPages: number) =>
  Math.min(Math.max(page, 0), Math.max(totalPages - 1, 0));

const useCompleteConnectionPages = ({
  currentPage,
  currentQuery,
  queryKey,
  fetchPage,
}: {
  currentPage: number;
  currentQuery: PageQueryResult;
  queryKey: PageKeyFactory;
  fetchPage: PageFetcher;
}) => {
  const totalPages = currentQuery.data?.totalPages ?? 0;
  const otherPageNumbers = Array.from(
    { length: totalPages },
    (_, page) => page
  ).filter((page) => page !== currentPage);
  const otherPageQueries = useQueries({
    queries: otherPageNumbers.map((page) => {
      const query = { page, size: LIST_SIZE };
      return {
        queryKey: queryKey(query),
        queryFn: () => fetchPage(query),
      };
    }),
  });
  const otherPages = new Map(
    otherPageNumbers.map(
      (page, index) => [page, otherPageQueries[index]?.data] as const
    )
  );
  const pageData = (page: number) =>
    page === currentPage ? currentQuery.data : otherPages.get(page);
  const allPages = Array.from({ length: totalPages }, (_, page) =>
    pageData(page)
  );
  const isLoading =
    currentQuery.isLoading ||
    currentQuery.isFetching ||
    otherPageQueries.some((query) => query.isPending || query.isFetching);
  const isError =
    currentQuery.isError || otherPageQueries.some((query) => query.isError);
  const isComplete =
    !isLoading &&
    !isError &&
    currentQuery.data !== undefined &&
    (totalPages === 0 || allPages.every((page) => page !== undefined));

  return {
    totalPages,
    pageData,
    allItems: isComplete
      ? allPages.flatMap((page) => page?.connectionList ?? [])
      : [],
    isLoading,
    isError,
    isComplete,
    refetch: () => {
      void currentQuery.refetch();
      otherPageQueries.forEach((query) => void query.refetch());
    },
  };
};

const roleConnections = (
  items: ConnectListItemDTO[] | undefined,
  opponentRole: ManagedRole
) => (items ?? []).filter((item) => item.opponent.role === opponentRole);

const roleSearchResults = (
  items: ConnectSearchMemberDTO[] | undefined,
  opponentRole: ManagedRole
) => (items ?? []).filter((item) => item.role === opponentRole);

export const GuardianManagementPanel = () => {
  const member = useMemberStore((state) => state.member);

  if (member?.role !== 'ROLE_STUDENT' && member?.role !== 'ROLE_PARENT') {
    return null;
  }

  const opponentRole =
    member.role === 'ROLE_STUDENT' ? 'ROLE_PARENT' : 'ROLE_STUDENT';

  return (
    <GuardianConnectionManagementPanel
      key={member.role}
      opponentRole={opponentRole}
    />
  );
};

const GuardianConnectionManagementPanel = ({
  opponentRole,
}: {
  opponentRole: ManagedRole;
}) => {
  const [keyword, setKeyword] = useState('');
  const [connectedPage, setConnectedPage] = useState(0);
  const [sentPage, setSentPage] = useState(0);
  const [receivedPage, setReceivedPage] = useState(0);
  const [submittingEmail, setSubmittingEmail] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ConnectListItemDTO | null>(
    null
  );
  const [actionError, setActionError] = useState('');

  const connectedQuery = useConnectionList({
    page: connectedPage,
    size: LIST_SIZE,
  });
  const sentQuery = useSentConnectionList({ page: sentPage, size: LIST_SIZE });
  const receivedQuery = useReceivedConnectionList({
    page: receivedPage,
    size: LIST_SIZE,
  });
  const connectedPages = useCompleteConnectionPages({
    currentPage: connectedPage,
    currentQuery: connectedQuery,
    queryKey: connectionKeys.list,
    fetchPage: repository.connect.getConnectionList,
  });
  const sentPages = useCompleteConnectionPages({
    currentPage: sentPage,
    currentQuery: sentQuery,
    queryKey: connectionKeys.sentList,
    fetchPage: repository.connect.getSentConnectionList,
  });
  const receivedPages = useCompleteConnectionPages({
    currentPage: receivedPage,
    currentQuery: receivedQuery,
    queryKey: connectionKeys.receivedList,
    fetchPage: repository.connect.getReceivedConnectionList,
  });
  const searchQuery = useSearchConnectionMembers(
    { keyword: keyword.trim() || ' ' },
    { enabled: keyword.trim().length > 0 }
  );
  const createConnection = useCreateConnection();
  const acceptConnection = useAcceptConnection();
  const rejectConnection = useRejectConnection();
  const deleteConnection = useDeleteConnection();

  const safeConnectedPage = normalizePage(
    connectedPage,
    connectedPages.totalPages
  );
  const safeSentPage = normalizePage(sentPage, sentPages.totalPages);
  const safeReceivedPage = normalizePage(
    receivedPage,
    receivedPages.totalPages
  );

  useEffect(() => {
    if (connectedPage !== safeConnectedPage) {
      setConnectedPage(safeConnectedPage);
    }
  }, [connectedPage, safeConnectedPage]);
  useEffect(() => {
    if (sentPage !== safeSentPage) setSentPage(safeSentPage);
  }, [safeSentPage, sentPage]);
  useEffect(() => {
    if (receivedPage !== safeReceivedPage) {
      setReceivedPage(safeReceivedPage);
    }
  }, [receivedPage, safeReceivedPage]);

  const connected = roleConnections(
    connectedPages.pageData(safeConnectedPage)?.connectionList,
    opponentRole
  ).filter((item) => item.state === 'APPROVED');
  const sent = roleConnections(
    sentPages.pageData(safeSentPage)?.connectionList,
    opponentRole
  ).filter((item) => item.state === 'PENDING');
  const received = roleConnections(
    receivedPages.pageData(safeReceivedPage)?.connectionList,
    opponentRole
  ).filter((item) => item.state === 'PENDING');
  const allConnected = roleConnections(connectedPages.allItems, opponentRole);
  const allSent = roleConnections(sentPages.allItems, opponentRole);
  const allReceived = roleConnections(receivedPages.allItems, opponentRole);
  const searchResults = roleSearchResults(searchQuery.data, opponentRole);
  const opponentLabel = opponentRole === 'ROLE_PARENT' ? '보호자' : '학생';
  const opponentSubject =
    opponentRole === 'ROLE_PARENT' ? '보호자가' : '학생이';
  const opponentWith = opponentRole === 'ROLE_PARENT' ? '보호자와' : '학생과';
  const opponentObject = opponentRole === 'ROLE_PARENT' ? '보호자를' : '학생을';

  const knownEmails = useMemo(
    () =>
      new Set(
        [...allConnected, ...allSent, ...allReceived]
          .filter(
            (item) => item.state === 'APPROVED' || item.state === 'PENDING'
          )
          .map((item) => item.opponent.email.toLowerCase())
      ),
    [allConnected, allReceived, allSent]
  );

  const listFailed =
    connectedPages.isError || sentPages.isError || receivedPages.isError;
  const listLoading =
    connectedPages.isLoading || sentPages.isLoading || receivedPages.isLoading;
  const duplicateIndexReady =
    connectedPages.isComplete &&
    sentPages.isComplete &&
    receivedPages.isComplete;

  const retryLists = () => {
    connectedPages.refetch();
    sentPages.refetch();
    receivedPages.refetch();
  };

  const requestConnection = (email: string) => {
    if (
      !duplicateIndexReady ||
      knownEmails.has(email.toLowerCase()) ||
      submittingEmail !== null
    )
      return;
    setActionError('');
    setSubmittingEmail(email);
    createConnection.mutate(email, {
      onError: () => setActionError('연결 요청을 보내지 못했어요.'),
      onSettled: () => setSubmittingEmail(null),
    });
  };

  const decideRequest = (action: 'accept' | 'reject', connectionId: number) => {
    setActionError('');
    const mutation = action === 'accept' ? acceptConnection : rejectConnection;
    mutation.mutate(connectionId, {
      onError: () => setActionError('연결 요청을 처리하지 못했어요.'),
    });
  };

  return (
    <section
      className="gap-block-gap mt-block-gap flex flex-col"
      data-testid="guardian-management-panel"
    >
      <header>
        <h2 className="text-gray-12 font-title-heading">
          {opponentLabel} 연결 관리
        </h2>
        <p className="text-gray-8 text-ui-choice mt-inline-gap-xs">
          승인된 {opponentWith} 연결 요청을 확인해요.
        </p>
      </header>

      {listLoading && (
        <div
          className="bg-surface-skeleton-alt h-row-min rounded-row animate-pulse"
          aria-label="보호자 연결 목록을 불러오는 중"
        />
      )}

      {listFailed && (
        <div className="border-system-warning bg-system-warning-alt rounded-row p-card-pad border">
          <p className="text-system-warning-text text-sm font-bold">
            {opponentLabel} 연결 목록을 불러오지 못했어요.
          </p>
          <Button
            size="xsmall"
            variant="outlined"
            className="mt-content-gap"
            onClick={retryLists}
          >
            연결 목록 다시 불러오기
          </Button>
        </div>
      )}

      {!listLoading && !listFailed && (
        <>
          <ConnectionSection
            title={`연결된 ${opponentLabel}`}
            emptyText={`연결된 ${opponentSubject} 없어요. 아래에서 이메일로 찾아보세요.`}
            items={connected}
            page={safeConnectedPage}
            totalPages={connectedPages.totalPages}
            last={safeConnectedPage >= connectedPages.totalPages - 1}
            onPageChange={setConnectedPage}
            renderActions={(item) => (
              <Button
                size="xsmall"
                variant="outlined"
                onClick={() => setDeleteTarget(item)}
              >
                연결 해제
              </Button>
            )}
          />

          <ConnectionSection
            title="받은 연결 요청"
            emptyText={`받은 ${opponentLabel} 연결 요청이 없어요.`}
            items={received}
            page={safeReceivedPage}
            totalPages={receivedPages.totalPages}
            last={safeReceivedPage >= receivedPages.totalPages - 1}
            onPageChange={setReceivedPage}
            renderActions={(item) => (
              <>
                <Button
                  size="xsmall"
                  disabled={
                    acceptConnection.isPending || rejectConnection.isPending
                  }
                  onClick={() => decideRequest('accept', item.id)}
                >
                  수락
                </Button>
                <Button
                  size="xsmall"
                  variant="outlined"
                  disabled={
                    acceptConnection.isPending || rejectConnection.isPending
                  }
                  onClick={() => decideRequest('reject', item.id)}
                >
                  거절
                </Button>
              </>
            )}
          />

          <ConnectionSection
            title="보낸 연결 요청"
            emptyText={`보낸 ${opponentLabel} 연결 요청이 없어요.`}
            items={sent}
            page={safeSentPage}
            totalPages={sentPages.totalPages}
            last={safeSentPage >= sentPages.totalPages - 1}
            onPageChange={setSentPage}
          />
        </>
      )}

      <div className="border-gray-3 rounded-card gap-content-gap p-card-pad flex flex-col border">
        <label
          htmlFor="guardian-search"
          className="text-gray-12 text-sm font-bold"
        >
          {opponentLabel} 이메일로 찾기
        </label>
        <Input
          id="guardian-search"
          value={keyword}
          onChange={(event) => setKeyword(event.target.value)}
          placeholder="이메일 또는 이름"
        />
        {searchQuery.isError && (
          <div>
            <p className="text-system-warning-text text-ui-choice">
              {opponentLabel} 검색에 실패했어요.
            </p>
            <Button
              size="xsmall"
              variant="outlined"
              onClick={() => void searchQuery.refetch()}
            >
              검색 다시 시도
            </Button>
          </div>
        )}
        {keyword.trim() && !searchQuery.isLoading && !searchQuery.isError && (
          <div className="gap-content-gap flex flex-col">
            {searchResults.length === 0 ? (
              <p className="text-gray-8 text-ui-choice">
                연결할 수 있는 {opponentObject} 찾지 못했어요.
              </p>
            ) : (
              searchResults.map((result) => {
                const duplicate = knownEmails.has(result.email.toLowerCase());
                const duplicateCheckUnavailable = !duplicateIndexReady;
                return (
                  <div
                    key={result.memberId}
                    className="gap-content-gap flex items-center"
                  >
                    <ConnectionIdentity
                      name={result.name}
                      email={result.email}
                    />
                    <Button
                      size="xsmall"
                      disabled={
                        duplicate ||
                        duplicateCheckUnavailable ||
                        submittingEmail !== null
                      }
                      onClick={() => requestConnection(result.email)}
                    >
                      {duplicate
                        ? '연결 요청됨'
                        : duplicateCheckUnavailable
                          ? listFailed
                            ? '연결 확인 필요'
                            : '연결 확인 중'
                          : '연결 요청'}
                    </Button>
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>

      {actionError && (
        <p
          className="text-system-warning-text text-ui-choice"
          role="alert"
        >
          {actionError}
        </p>
      )}

      <ConfirmDialog
        open={deleteTarget !== null}
        dispatch={(action) => {
          if (action.type === 'CLOSE') setDeleteTarget(null);
        }}
        variant="confirm-cancel"
        title={`${opponentLabel} 연결을 해제할까요?`}
        description="연결을 해제한 뒤에는 다시 연결 요청이 필요해요."
        confirmText="연결 해제"
        cancelText="취소"
        pending={deleteConnection.isPending}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (!deleteTarget) return;
          setActionError('');
          deleteConnection.mutate(deleteTarget.id, {
            onSuccess: () => setDeleteTarget(null),
            onError: () => setActionError('보호자 연결을 해제하지 못했어요.'),
          });
        }}
      />
    </section>
  );
};

const ConnectionSection = ({
  title,
  emptyText,
  items,
  page,
  totalPages,
  last,
  onPageChange,
  renderActions,
}: {
  title: string;
  emptyText: string;
  items: ConnectListItemDTO[];
  page: number;
  totalPages: number;
  last: boolean;
  onPageChange: (page: number) => void;
  renderActions?: (item: ConnectListItemDTO) => ReactNode;
}) => (
  <div className="border-gray-3 rounded-card gap-content-gap p-card-pad flex flex-col border">
    <h3 className="text-gray-12 text-sm font-bold">{title}</h3>
    {items.length === 0 ? (
      <p className="text-gray-8 text-ui-choice">{emptyText}</p>
    ) : (
      items.map((item) => (
        <div
          key={item.id}
          className="gap-content-gap flex items-center"
        >
          <ConnectionIdentity
            name={item.opponent.name}
            email={item.opponent.email}
          />
          {renderActions && (
            <div className="gap-inline-gap flex">{renderActions(item)}</div>
          )}
        </div>
      ))
    )}
    {totalPages > 1 && (
      <div className="gap-inline-gap flex items-center justify-end">
        <Button
          size="xsmall"
          variant="outlined"
          disabled={page === 0}
          aria-label={`${title} 이전 페이지`}
          onClick={() => onPageChange(page - 1)}
        >
          이전
        </Button>
        <span className="text-gray-8 text-ui-choice">
          {page + 1} / {totalPages}
        </span>
        <Button
          size="xsmall"
          variant="outlined"
          disabled={last}
          aria-label={`${title} 다음 페이지`}
          onClick={() => onPageChange(page + 1)}
        >
          다음
        </Button>
      </div>
    )}
  </div>
);

const ConnectionIdentity = ({
  name,
  email,
}: {
  name: string;
  email: string;
}) => (
  <span className="min-w-0 flex-1">
    <b className="text-gray-12 block truncate text-sm">
      {name.trim() || email}
    </b>
    <small className="text-gray-8 text-ui-choice block truncate">{email}</small>
  </span>
);
