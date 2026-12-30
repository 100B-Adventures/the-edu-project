'use client';

import { useMemo, useRef, useState } from 'react';

import Link from 'next/link';

import type { KeywordMap, KeywordMapKeyword } from '@/entities/keyword-map';
import { Button, EmptyState, Input } from '@/shared/components/ui';
import { PRIVATE } from '@/shared/constants/route';
import { cn } from '@/shared/lib';
import { isMvpHShellEnabled } from '@/shared/lib/mvp-h-slice';
import {
  List,
  Map as MapIcon,
  Pencil,
  Trash2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';

type KeywordMapViewProps = {
  map: KeywordMap;
  centeredKeywordId?: number;
  onRename: (keywordId: number, name: string) => void;
  onDelete: (keywordId: number) => void;
  mutationPending?: boolean;
  /** 지금 보는 노트에 확인을 기다리는 개념 후보가 있다. 노트가 이미 있어 첫 노트를 권하지 않는다. */
  hasPendingSuggestions?: boolean;
};

type Position = { x: number; y: number };

const noteHref = (nodeId: number, pageId: number) =>
  isMvpHShellEnabled()
    ? PRIVATE.DASHBOARD.UNIT_NOTE_WRITE(nodeId, pageId)
    : `${PRIVATE.DASHBOARD.UNIT_NOTE_ROOM(nodeId)}?pageId=${pageId}`;

const MIN_ZOOM = 0.55;
const MAX_ZOOM = 2.5;

const buildPositions = (
  keywords: KeywordMapKeyword[],
  centeredKeywordId?: number
) => {
  const positions = new Map<number, Position>();
  const radius = 34;
  const ringKeywords = centeredKeywordId
    ? keywords.filter((keyword) => keyword.id !== centeredKeywordId)
    : keywords;
  if (centeredKeywordId) {
    positions.set(centeredKeywordId, { x: 50, y: 50 });
  }
  ringKeywords.forEach((keyword, index) => {
    const angle =
      (Math.PI * 2 * index) / Math.max(ringKeywords.length, 1) - Math.PI / 2;
    positions.set(keyword.id, {
      x: 50 + Math.cos(angle) * radius,
      y: 50 + Math.sin(angle) * radius,
    });
  });
  return positions;
};

const KeywordEditor = ({
  keyword,
  onRename,
  onDelete,
  pending,
}: {
  keyword: KeywordMapKeyword;
  onRename: (keywordId: number, name: string) => void;
  onDelete: (keywordId: number) => void;
  pending?: boolean;
}) => {
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [name, setName] = useState(keyword.name);

  return (
    <div className="border-line-line1 rounded-card gap-content-gap p-card-pad flex flex-col border bg-white">
      <div className="gap-inline-gap flex min-w-0 items-center justify-between">
        {editing ? (
          <form
            className="gap-inline-gap flex min-w-0 flex-1"
            onSubmit={(event) => {
              event.preventDefault();
              const nextName = name.trim();
              if (!nextName || nextName === keyword.name) {
                setEditing(false);
                setName(keyword.name);
                return;
              }
              onRename(keyword.id, nextName);
              setEditing(false);
            }}
          >
            <Input
              value={name}
              maxLength={80}
              aria-label={`${keyword.name} 키워드 이름`}
              onChange={(event) => setName(event.target.value)}
            />
            <Button
              size="small"
              type="submit"
              disabled={pending}
            >
              저장
            </Button>
          </form>
        ) : (
          <Button
            variant="unstyled"
            className="min-h-control-md text-left"
            onClick={() => setEditing(true)}
          >
            <span className="font-body2-heading text-text-main">
              {keyword.name}
            </span>
            <span className="font-caption-normal text-gray-8 ml-inline-gap">
              {keyword.occurrenceCount}번 · 노트 {keyword.noteCount}쪽
            </span>
          </Button>
        )}
        {!editing && !confirmDelete && (
          <div className="gap-inline-gap flex shrink-0">
            <Button
              variant="ghost"
              size="icon"
              aria-label={`${keyword.name} 이름 고치기`}
              onClick={() => setEditing(true)}
            >
              <Pencil
                aria-hidden="true"
                className="size-4"
              />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              aria-label={`${keyword.name} 키워드 지우기`}
              disabled={pending}
              onClick={() => setConfirmDelete(true)}
            >
              <Trash2
                aria-hidden="true"
                className="size-4"
              />
            </Button>
          </div>
        )}
        {confirmDelete && (
          <div className="gap-inline-gap flex shrink-0">
            <Button
              variant="danger"
              size="small"
              disabled={pending}
              onClick={() => onDelete(keyword.id)}
            >
              정말 지우기
            </Button>
            <Button
              variant="ghost"
              size="small"
              onClick={() => setConfirmDelete(false)}
            >
              취소
            </Button>
          </div>
        )}
      </div>
    </div>
  );
};

export const KeywordMapView = ({
  map,
  centeredKeywordId,
  onRename,
  onDelete,
  mutationPending,
  hasPendingSuggestions,
}: KeywordMapViewProps) => {
  const [listMode, setListMode] = useState(map.mode === 'LIST');
  const [selectedId, setSelectedId] = useState<number | null>(
    centeredKeywordId ?? null
  );
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState<Position>({ x: 0, y: 0 });
  const pointers = useRef(new Map<number, Position>());
  const lastPinchDistance = useRef<number | null>(null);
  const positions = useMemo(
    () => buildPositions(map.keywords, centeredKeywordId),
    [centeredKeywordId, map.keywords]
  );
  const selected = map.keywords.find((keyword) => keyword.id === selectedId);

  if (map.keywords.length === 0) {
    if (hasPendingSuggestions)
      return <EmptyState title="개념 후보를 확인해 저장하면 지도에 들어가요" />;
    return (
      <EmptyState
        title="첫 개념노트를 쓰면 여기부터 채워져요"
        description="노트에 키워드를 연결하면 내 개념 지도가 차곡차곡 생겨요."
        action={
          <Button asChild>
            <Link href={PRIVATE.DASHBOARD.UNIT_NOTES}>첫 노트 쓰기</Link>
          </Button>
        }
      />
    );
  }

  const setSafeZoom = (next: number) =>
    setZoom(Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, next)));

  return (
    <section className="gap-section-gap flex min-w-0 flex-col">
      <header className="gap-content-gap flex flex-wrap items-start justify-between">
        <div>
          <h2 className="font-headline1-heading text-text-main">개념 지도</h2>
          <p className="font-body2-normal text-gray-9 mt-inline-gap">
            같은 노트에 함께 나온 키워드는 선으로 이어져요.
          </p>
        </div>
        {map.mode === 'GRAPH' && (
          <Button
            variant="outlined"
            size="small"
            onClick={() => setListMode((current) => !current)}
          >
            {listMode ? (
              <MapIcon
                aria-hidden="true"
                className="size-4"
              />
            ) : (
              <List
                aria-hidden="true"
                className="size-4"
              />
            )}
            {listMode ? '키워드 그림 보기' : '키워드 목록 보기'}
          </Button>
        )}
      </header>

      {map.mode === 'LIST' && (
        <p className="border-orange-3 bg-orange-1 text-orange-11 rounded-card p-card-pad font-body2-heading border">
          개념이 10개 넘게 쌓이면 서로 이어진 그림이 보여요
        </p>
      )}

      {listMode || map.mode === 'LIST' ? (
        <div className="gap-content-gap tablet:grid-cols-2 grid min-w-0 grid-cols-1">
          {map.keywords.map((keyword) => (
            <KeywordEditor
              key={keyword.id}
              keyword={keyword}
              onRename={onRename}
              onDelete={onDelete}
              pending={mutationPending}
            />
          ))}
        </div>
      ) : (
        <div className="gap-content-gap desktop:grid-cols-3 grid min-w-0 grid-cols-1">
          <div className="border-line-line1 rounded-card desktop:col-span-2 relative min-w-0 overflow-hidden border bg-white">
            <div className="gap-inline-gap top-content-gap right-content-gap absolute z-10 flex">
              <Button
                variant="outlined"
                size="icon"
                aria-label="키워드 지도 축소"
                onClick={() => setSafeZoom(zoom - 0.2)}
              >
                <ZoomOut
                  aria-hidden="true"
                  className="size-4"
                />
              </Button>
              <Button
                variant="outlined"
                size="icon"
                aria-label="키워드 지도 확대"
                onClick={() => setSafeZoom(zoom + 0.2)}
              >
                <ZoomIn
                  aria-hidden="true"
                  className="size-4"
                />
              </Button>
            </div>
            <svg
              role="img"
              aria-label="내 노트 키워드 연결 그림"
              className="aspect-square w-full touch-none select-none"
              viewBox="0 0 100 100"
              onWheel={(event) => {
                event.preventDefault();
                setSafeZoom(zoom + (event.deltaY < 0 ? 0.12 : -0.12));
              }}
              onPointerDown={(event) => {
                event.currentTarget.setPointerCapture?.(event.pointerId);
                pointers.current.set(event.pointerId, {
                  x: event.clientX,
                  y: event.clientY,
                });
              }}
              onPointerMove={(event) => {
                const previous = pointers.current.get(event.pointerId);
                if (!previous) return;
                pointers.current.set(event.pointerId, {
                  x: event.clientX,
                  y: event.clientY,
                });
                const active = [...pointers.current.values()];
                if (active.length === 1) {
                  setOffset((current) => ({
                    x: current.x + (event.clientX - previous.x) / 4,
                    y: current.y + (event.clientY - previous.y) / 4,
                  }));
                } else if (active.length === 2) {
                  const [firstPointer, secondPointer] = active;
                  if (!firstPointer || !secondPointer) return;
                  const distance = Math.hypot(
                    firstPointer.x - secondPointer.x,
                    firstPointer.y - secondPointer.y
                  );
                  if (lastPinchDistance.current !== null) {
                    setSafeZoom(
                      zoom + (distance - lastPinchDistance.current) / 180
                    );
                  }
                  lastPinchDistance.current = distance;
                }
              }}
              onPointerUp={(event) => {
                pointers.current.delete(event.pointerId);
                if (pointers.current.size < 2) lastPinchDistance.current = null;
              }}
              onPointerCancel={(event) => {
                pointers.current.delete(event.pointerId);
                lastPinchDistance.current = null;
              }}
            >
              <g
                transform={`translate(${offset.x} ${offset.y}) translate(50 50) scale(${zoom}) translate(-50 -50)`}
              >
                {map.connections.map((connection) => {
                  const source = positions.get(connection.sourceId);
                  const target = positions.get(connection.targetId);
                  if (!source || !target) return null;
                  return (
                    <line
                      key={`${connection.sourceId}-${connection.targetId}`}
                      x1={source.x}
                      y1={source.y}
                      x2={target.x}
                      y2={target.y}
                      className="stroke-line-line2"
                      strokeWidth={Math.min(
                        1.6,
                        0.35 + connection.weight * 0.16
                      )}
                    />
                  );
                })}
                {map.keywords.map((keyword) => {
                  const position = positions.get(keyword.id);
                  if (!position) return null;
                  const selectedKeyword = keyword.id === selectedId;
                  return (
                    <g
                      key={keyword.id}
                      role="button"
                      tabIndex={0}
                      aria-label={`${keyword.name}, 노트 ${keyword.noteCount}쪽`}
                      className="cursor-pointer outline-none"
                      transform={`translate(${position.x} ${position.y})`}
                      onClick={() => setSelectedId(keyword.id)}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter' || event.key === ' ') {
                          event.preventDefault();
                          setSelectedId(keyword.id);
                        }
                      }}
                    >
                      <circle
                        r={Math.min(
                          9,
                          4.5 + Math.sqrt(keyword.occurrenceCount) * 1.25
                        )}
                        className={cn(
                          'fill-orange-3 stroke-orange-9',
                          selectedKeyword && 'fill-orange-5 stroke-orange-11',
                          keyword.newKeyword &&
                            'motion-safe:animate-in motion-safe:zoom-in-50 motion-safe:duration-700 motion-reduce:stroke-2'
                        )}
                        strokeWidth={selectedKeyword ? 1.6 : 0.8}
                      />
                      <text
                        textAnchor="middle"
                        y="0.8"
                        className="fill-text-main pointer-events-none font-semibold"
                        fontSize="3"
                      >
                        {keyword.name}
                      </text>
                    </g>
                  );
                })}
              </g>
            </svg>
          </div>

          <aside
            className="border-line-line1 rounded-card p-card-pad min-w-0 border bg-white"
            aria-live="polite"
          >
            {selected ? (
              <div className="gap-content-gap flex min-w-0 flex-col">
                <KeywordEditor
                  keyword={selected}
                  onRename={onRename}
                  onDelete={onDelete}
                  pending={mutationPending}
                />
                <div>
                  <h2 className="font-body2-heading text-text-main">
                    이 키워드가 나온 노트
                  </h2>
                  <ul className="gap-inline-gap mt-content-gap flex flex-col">
                    {selected.notes.map((note) => (
                      <li key={note.pageId}>
                        <Link
                          href={noteHref(note.nodeId, note.pageId)}
                          className="focus-ring border-line-line1 rounded-card font-body2-normal text-text-main hover:bg-gray-1 min-h-control-md px-card-pad flex items-center justify-between border"
                        >
                          <span>{note.noteTitle}</span>
                          <span className="font-caption-normal text-gray-8">
                            {note.pagePosition}쪽
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            ) : (
              <p className="font-body2-normal text-gray-9">
                키워드를 누르면 이 개념이 나온 노트를 볼 수 있어요.
              </p>
            )}
          </aside>
        </div>
      )}
    </section>
  );
};
