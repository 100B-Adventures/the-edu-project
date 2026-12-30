import { StatusBadge } from '@/shared/components/ui/status-badge';

import type { DeclarationKind } from '../../model/types';
import { declarationKindLabel } from './declaration-kinds';

const REASONS = [
  {
    lead: '남에게 보인 약속은 다시 시작할 핑계를 줄여요.',
    rest: '한 줄이 다음 공부의 시작점이 돼요.',
  },
  {
    lead: '이름·학교·성적은 보이지 않아요.',
    rest: '언제든 나만 보기로 돌릴 수 있어요.',
  },
];

/** 시안 declare.html `.dcl`: 옅은 노트 바탕 칸 + 주황 점 목록. */
export const DeclarationDisclosure = () => (
  <section
    aria-label="공개 전 안내"
    data-testid="declare-disclosure"
    className="bg-odok-why-bg border-line-line1 rounded-card border px-4 py-3.5"
  >
    <h3 className="font-body2-heading text-text-main mb-1.5">
      공개하면 왜 좋은가요
    </h3>
    <ul className="font-body2-normal text-gray-10 flex flex-col gap-1.5">
      {REASONS.map((reason) => (
        <li
          key={reason.lead}
          className="before:bg-odok-acc before:rounded-pill relative pl-3.5 before:absolute before:top-2 before:left-0 before:size-1.5"
        >
          <b>{reason.lead}</b> {reason.rest}
        </li>
      ))}
    </ul>
  </section>
);

/** 시안 `.pvw`: '공개될 모습' 아래 흰 카드(종류 배지 · 익명 줄 · 따옴표 첫 줄). 사진이 없으면 `.eg-line` 한 줄. */
export const DeclarationPreview = ({
  kind,
  body,
  nameChip,
  hasPhoto,
  children,
}: {
  /** 시안 declare.html: 공개 이름 칩은 미리보기 카드 안에 있다. */
  children?: React.ReactNode;
  kind: DeclarationKind;
  body: string;
  nameChip: string | null;
  hasPhoto: boolean;
}) => (
  <div
    aria-label="공개될 모습 미리보기"
    className="flex flex-col gap-1.5"
  >
    <small className="font-caption-heading text-gray-9">공개될 모습</small>
    <div className="border-line-line1 rounded-card flex flex-col items-start gap-1.5 border bg-white p-3">
      {/* 공개 카드에 그려지는 내용. 칩은 고르는 도구라 밖에 둔다. */}
      <div
        data-testid="declare-preview"
        className="contents"
      >
        <StatusBadge
          variant="primary"
          label={declarationKindLabel(kind) ?? '다짐'}
        />
        <span className="font-caption-normal text-gray-9">
          익명{nameChip ? ` · ${nameChip}` : ''}
        </span>
        <q className="font-body1-heading text-text-main [overflow-wrap:anywhere]">
          {body.trim().split(/\r?\n/)[0] || '여기에 쓴 첫 줄이 보여요'}
        </q>
        {!hasPhoto && (
          <p
            data-testid="declare-preview-nophoto"
            className="bg-gray-1 border-line-line1 rounded-card font-caption-heading text-gray-10 self-stretch border px-3 py-2"
          >
            사진 없이 다짐만 공개돼요
          </p>
        )}
      </div>
      {children}
    </div>
  </div>
);
