'use client';

import Image from 'next/image';
import Link from 'next/link';

import { useMyTreeQuery } from '@/features/weakness-tree/hooks/use-tree';
import { Button } from '@/shared/components/ui/button';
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

/** 부모(앞 개념)·바로 다음 형제(다음 개념)·첫 자식(이어서). 노트가 없는 개념도 싣는다: 눌러 가면 그 단원 화면에서 노트를 올릴 수 있다. */
export const pickLinkedConcepts = (
  nodes: readonly TreeNode[],
  nodeId: number
): { node: TreeNode; relation: Relation }[] => {
  const self = nodes.find((node) => Number(node.nodeId) === nodeId);
  if (!self) return [];
  const parent = nodes.find((node) => node.nodeId === self.parentId);
  const next = nodes
    .filter(
      (node) => node.parentId === self.parentId && Number(node.nodeId) > nodeId
    )
    .sort(byId)[0];
  const child = nodes
    .filter((node) => node.parentId === self.nodeId)
    .sort(byId)[0];
  return [
    next && { node: next, relation: '다음 개념' as const },
    child && { node: child, relation: '이어서' as const },
    parent && { node: parent, relation: '앞 개념' as const },
  ].filter(Boolean) as { node: TreeNode; relation: Relation }[];
};

/** 시안 note-view.html '이어진 개념' 창: 다음·이어서·앞 개념 카드(그림 + 이름 + 관계). 데이터는 GET /api/common/tree. */
export type LinkedOpen = {
  nodeId: number;
  name: string;
  relation: string;
  src?: string;
};

export const LinkedConcepts = ({
  nodeId,
  onOpen,
  extra,
}: {
  nodeId: number;
  /** 있으면 카드를 눌렀을 때 이동하지 않고 이 노트를 크게 보여 달라고 알린다(시안 .lbx). */
  onOpen?: (item: LinkedOpen) => void;
  /** 카드 격자 끝에 붙는 카드(시안 '이 개념 쓰는 문제'). */
  extra?: React.ReactNode;
}) => {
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
      {items.length === 0 && !extra ? (
        <p className="font-body2-normal text-gray-9">
          {tree.isPending ? '불러오는 중이에요' : '이어진 개념이 아직 없어요'}
        </p>
      ) : (
        <ul className="gap-content-gap grid grid-cols-2">
          {items.map(({ node, relation }) => {
            const src = cover(node.nodeId);
            return (
              <li key={node.nodeId}>
                {onOpen ? (
                  <Button
                    type="button"
                    variant="unstyled"
                    data-testid="note-linked-open"
                    onClick={() =>
                      onOpen({
                        nodeId: Number(node.nodeId),
                        name: node.displayName,
                        relation,
                        src: src ?? undefined,
                      })
                    }
                    className="min-h-touch-min gap-inline-gap h-auto w-full flex-col items-stretch text-left"
                  >
                    <span className="bg-gray-1 rounded-button relative block aspect-[4/3] overflow-hidden">
                      {src ? (
                        <Image
                          src={src}
                          alt=""
                          width={320}
                          height={240}
                          unoptimized
                          className="size-full object-cover object-left-top"
                        />
                      ) : (
                        <span
                          data-testid="note-linked-empty"
                          className="border-line-line2 font-caption-normal text-gray-9 flex size-full items-center justify-center border border-dashed"
                        >
                          아직 노트가 없어요
                        </span>
                      )}
                    </span>
                    <b className="font-body2-heading text-text-main text-single-line">
                      {node.displayName}
                    </b>
                    <small className="font-caption-normal text-gray-9">
                      {relation}
                    </small>
                  </Button>
                ) : (
                  <Link
                    href={PRIVATE.DASHBOARD.UNIT_NOTE_ROOM(Number(node.nodeId))}
                    className="min-h-touch-min gap-inline-gap flex flex-col"
                  >
                    <span className="bg-gray-1 rounded-button relative block aspect-[4/3] overflow-hidden">
                      {src ? (
                        <Image
                          src={src}
                          alt=""
                          width={320}
                          height={240}
                          unoptimized
                          className="size-full object-cover object-left-top"
                        />
                      ) : (
                        <span
                          data-testid="note-linked-empty"
                          className="border-line-line2 font-caption-normal text-gray-9 flex size-full items-center justify-center border border-dashed"
                        >
                          아직 노트가 없어요
                        </span>
                      )}
                    </span>
                    <b className="font-body2-heading text-text-main text-single-line">
                      {node.displayName}
                    </b>
                    <small className="font-caption-normal text-gray-9">
                      {relation}
                    </small>
                  </Link>
                )}
              </li>
            );
          })}
          {extra}
        </ul>
      )}
    </section>
  );
};
