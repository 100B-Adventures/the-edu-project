import type { DeclarationKind } from '../../model/types';

/** 종류 칩 4개. 각오=RESOLVE · 회고=RETRO · 다짐=PLEDGE · 계획=PLAN (FDD 3.0.7 §19.13). */
export const DECLARATION_KINDS: { id: DeclarationKind; label: string }[] = [
  { id: 'RESOLVE', label: '각오' },
  { id: 'RETRO', label: '회고' },
  { id: 'PLEDGE', label: '다짐' },
  { id: 'PLAN', label: '계획' },
];

export const declarationKindLabel = (kind?: DeclarationKind | null) =>
  DECLARATION_KINDS.find((item) => item.id === kind)?.label ?? null;
