'use client';

import Link from 'next/link';

import { repository as treeRepository } from '@/entities/tree';
import { PUBLIC, subjectLabel } from '@/shared/constants';
import { useQuery } from '@tanstack/react-query';

/**
 * 시안 note.write 오른쪽 줄 '문제' 창(solve.html:295·334): 이 단원의 문제 목록. 누르면 그 문제 풀이 화면으로 간다.
 * 서버: GET /api/common/tree/{nodeId}/challenges (CommonTreeController.getChallengesByNode).
 */
export const NoteProblemPanel = ({ nodeId }: { nodeId: number }) => {
  const query = useQuery({
    queryKey: ['unit-note', 'node-challenges', nodeId],
    queryFn: () => treeRepository.getNodeChallenges(String(nodeId)),
  });
  if (query.isPending)
    return <p className="font-body2-normal text-gray-9">불러오는 중이에요.</p>;
  if (query.isError)
    return (
      <p className="font-body2-normal text-gray-9">
        이 단원의 문제를 불러오지 못했어요.
      </p>
    );
  const items = query.data;
  if (items.length === 0)
    return (
      <p className="font-body2-normal text-gray-9">
        이 단원에 연결된 문제가 아직 없어요.
      </p>
    );
  return (
    <ul
      data-testid="note-problem-list"
      className="gap-content-gap flex flex-col"
    >
      {items.map((item) => (
        <li key={item.challengeId}>
          <Link
            href={PUBLIC.OPEN_CHALLENGE.DETAIL(item.challengeId)}
            className="border-line-line1 rounded-card min-h-touch-min p-card-pad flex flex-col border bg-white"
          >
            <small className="font-caption-heading text-orange-10">
              {item.sourceText}
            </small>
            <span className="font-body2-heading text-text-main line-clamp-2">
              {item.questionText}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
};

/** 새 노트는 쪽이 없어 참고자료를 붙일 자리가 없다(서버 참고자료 API 는 쪽 단위: /pages/{pageId}/references). 저장하면 붙일 수 있다. */
export const NewNoteReferenceNotice = () => (
  <p
    data-testid="note-reference-notice"
    className="font-body2-normal text-gray-9"
  >
    노트를 저장하면 그 쪽에 유튜브·PDF·사진 참고자료를 붙일 수 있어요.
  </p>
);

/** FDD NW12: 쓰기 화면 제목 옆에 '과목 · 단원'. 트리에 없는 단원이면 null. */
export const noteWriteSubtitle = (
  nodes: ReadonlyArray<{
    nodeId: string;
    subject: string;
    displayName: string;
  }>,
  nodeId: number
): string | null => {
  const node = nodes.find((entry) => Number(entry.nodeId) === nodeId);
  if (!node) return null;
  return `${subjectLabel(node.subject)} · ${node.displayName}`;
};
