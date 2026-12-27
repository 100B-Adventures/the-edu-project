import Link from 'next/link';

import type { FeedItem } from '@/features/mvp-h-slice3/model/types';

/**
 * 시안 3.1.9 home.html `#b7` 자기선언: 머리(제목 · 한 줄 설명 · 게시판) 아래 선언 카드가 가로로 흐른다.
 * 시안의 그림과 학년은 공개 피드 응답에 없어 그 자리만 뺀다. 0건이면 구획을 그리지 않는다(부르는 쪽, D-033).
 */
export const HomeDeclarations = ({ items }: { items: readonly FeedItem[] }) => (
  <section
    aria-label="자기선언"
    data-testid="home-declarations"
    className="border-public-line mt-7 flex min-w-0 flex-col gap-3.5 border-t pt-7"
  >
    <div className="flex items-baseline gap-3.5">
      <h2 className="text-gray-12 text-odok-section shrink-0 font-black">
        자기선언
      </h2>
      <small className="text-gray-10 text-[length:var(--text-public-gnb-login)] font-bold break-keep">
        실전편을 읽고 올린 다짐
      </small>
      <Link
        href="/declarations/new"
        className="min-h-touch-min min-w-touch-min text-gray-12 ml-auto inline-flex shrink-0 items-center justify-end text-[length:var(--text-public-gnb-login)] font-extrabold"
      >
        게시판
      </Link>
    </div>
    {/* 시안은 카드가 둘 이상일 때의 흐름만 정했다. 한 장이면 흘려보내지 않는다(빈칸이 된다). */}
    {/* 초점 테두리는 바깥 상자에 그린다. 목록에 그리면 양 끝 흐림(mask)에 잘리고 흐르는 카드에 덮여 토막만 보인다. */}
    <div className="has-[>ul:focus-visible]:outline-gray-12 rounded-odok-shot has-[>ul:focus-visible]:outline-2 has-[>ul:focus-visible]:outline-offset-2">
      <ul
        // 흐르는 카드에는 누를 것이 없어 목록 자체가 초점을 받아야 키보드로 멈출 수 있다.
        tabIndex={items.length > 1 ? 0 : undefined}
        aria-label="공개선언 목록"
        className={`flex gap-3 overflow-hidden outline-hidden ${items.length > 1 ? 'odok-declaration-flow' : ''}`}
      >
        {items.map((item) => {
          const preview = item.preview?.trim();
          return (
            <li
              key={item.id}
              className="border-public-line rounded-odok-shot w-declaration-card flex shrink-0 flex-col justify-center gap-1.5 border bg-white p-4"
            >
              <b className="text-gray-12 font-odok-heavy line-clamp-2 text-[length:var(--text-public-quote)] leading-[1.45] break-keep">
                {preview ? `“${preview}”` : item.title}
              </b>
              <span className="text-gray-9 text-[length:var(--text-public-meta)] font-bold">
                {item.authorAlias ?? '익명'} · 공개선언
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  </section>
);
