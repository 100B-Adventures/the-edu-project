'use client';

import Image from 'next/image';
import Link from 'next/link';

import { useMyTreeQuery } from '@/features/weakness-tree/hooks/use-tree';
import { PRIVATE } from '@/shared/constants';

import { useUnitNoteLibraryQuery } from '../../hooks/use-unit-note-query';

type Relation = '앞 개념' | '이어서' | '다음 개념';

type TreeNode = {
  nodeId: string;
  parentId: string | null;
  displayName: string;
  unitNotePageCount: number;
};

const byId = (a: TreeNode, b: TreeNode) => Number(a.nodeId) - Number(b.nodeId);

/** 부모(앞 개념)·바로 다음 형제(다음 개념)·첫 자식(이어서) 중 노트가 있는 것만 고른다. 노트 없는 개념은 갈 곳이 없어 싣지 않는다. */
export const pickLinkedConcepts = (
  nodes: readonly TreeNode[],
  nodeId: number
): { node: TreeNode; relation: Relation }[] => {
  const self = nodes.find((node) => Number(node.nodeId) === nodeId);
  if (!self) return [];
  const withNotes = (node?: TreeNode) =>
    node && node.unitNotePageCount > 0 ? node : undefined;
  const parent = withNotes(nodes.find((node) => node.nodeId === self.parentId));
  const siblings = nodes
    .filter((node) => node.parentId === self.parentId)
    .sort(byId);
  const next = withNotes(
    siblings.find(
      (node) => Number(node.nodeId) > nodeId && node.unitNotePageCount > 0
    )
  );
  const children = nodes
    .filter((node) => node.parentId === self.nodeId)
    .sort(byId);
  const child = withNotes(children.find((node) => node.unitNotePageCount > 0));
  return [
    next && { node: next, relation: '다음 개념' as const },
    child && { node: child, relation: '이어서' as const },
    parent && { node: parent, relation: '앞 개념' as const },
  ].filter(Boolean) as { node: TreeNode; relation: Relation }[];
};

/** 시안 note-view.html '이어진 개념' 창: 다음·이어서·앞 개념 카드(그림 + 이름 + 관계). 데이터는 GET /api/common/tree. */
export const LinkedConcepts = ({ nodeId }: { nodeId: number }) => {
  const tree = useMyTreeQuery();
  const library = useUnitNoteLibraryQuery();
  const nodes = (tree.data?.groups ?? []).flatMap((group) => group.nodes);
  const items = pickLinkedConcepts(nodes, nodeId);
  const cover = (id: string) =>
    library.data?.nodes.find((node) => node.nodeId === Number(id))?.coverPage
      ?.viewUrl;

  return (
    <section
      aria-label="이어진 개념"
      data-testid="note-linked-concepts"
      className="border-line-line1 rounded-card p-card-pad gap-content-gap flex flex-col border bg-white"
    >
      <h2 className="font-body2-heading text-text-main">
        이어진 개념 {items.length}
      </h2>
      {items.length === 0 ? (
        <p className="font-body2-normal text-gray-9">
          {tree.isPending ? '불러오는 중이에요' : '이어진 개념이 아직 없어요'}
        </p>
      ) : (
        <ul className="gap-content-gap grid grid-cols-2">
          {items.map(({ node, relation }) => {
            const src = cover(node.nodeId);
            return (
              <li key={node.nodeId}>
                <Link
                  href={PRIVATE.DASHBOARD.UNIT_NOTE_ROOM(Number(node.nodeId))}
                  className="min-h-touch-min gap-inline-gap flex flex-col"
                >
                  <span className="bg-gray-1 rounded-button relative block aspect-[4/3] overflow-hidden">
                    {src && (
                      <Image
                        src={src}
                        alt=""
                        width={320}
                        height={240}
                        unoptimized
                        className="size-full object-cover object-left-top"
                      />
                    )}
                  </span>
                  <b className="font-body2-heading text-text-main text-single-line">
                    {node.displayName}
                  </b>
                  <small className="font-caption-normal text-gray-9">
                    {relation}
                  </small>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
};
