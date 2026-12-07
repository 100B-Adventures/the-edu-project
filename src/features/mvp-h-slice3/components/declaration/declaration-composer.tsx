'use client';

import { useState } from 'react';

import { Button } from '@/shared/components/ui/button';
import { StatusBadge } from '@/shared/components/ui/status-badge';
import { Textarea } from '@/shared/components/ui/textarea';
import { Toggle } from '@/shared/components/ui/toggle';
import { cn } from '@/shared/lib';

import { slice3Repository } from '../../api/slice3.repository';
import type { Declaration, DeclarationKind } from '../../model/types';
import { DECLARATION_KINDS, declarationKindLabel } from './declaration-kinds';

export const declarationEvaluation = (
  declaration: Declaration,
  aiConsent: boolean
) => {
  if (!aiConsent)
    return {
      badge: '평가 미신청',
      title: 'AI 평가 없이 저장했어요',
      description: '공개 여부는 평가와 관계없이 직접 정할 수 있어요.',
      warning: false,
    };
  if (declaration.evalStatus === 'COMPLETED' && declaration.evaluation)
    return {
      badge: '평가 완료',
      title: '다짐 평가가 도착했어요',
      description: declaration.evaluation,
      warning: false,
    };
  if (declaration.evalStatus === 'QUEUED')
    return {
      badge: '평가 중',
      title: '다짐 평가를 준비하고 있어요',
      description: '선언은 저장됐고, 평가가 끝나면 여기에 보여요.',
      warning: false,
    };
  if (declaration.evalStatus === 'WAITING')
    return {
      badge: '평가 지연',
      title: '평가는 나중에 붙어요',
      description:
        '선언은 안전하게 저장됐어요. 공개 여부는 직접 정할 수 있어요.',
      warning: true,
    };
  return {
    badge: '상태 확인 필요',
    title: '평가 상태를 확인할 수 없어요',
    description:
      '선언은 비공개로 저장됐어요. 현재 평가 상태는 확인할 수 없어 공개 전에 다시 확인해 주세요.',
    warning: true,
  };
};

type DeclarationComposerProps = {
  kind: DeclarationKind;
  onKindChange: (kind: DeclarationKind) => void;
  /** 저장·공개가 끝나면 왼쪽 목록을 다시 읽게 한다. */
  onChanged: () => void;
};

export const DeclarationComposer = ({
  kind,
  onKindChange,
  onChanged,
}: DeclarationComposerProps) => {
  const [body, setBody] = useState('');
  const [aiConsent, setAiConsent] = useState(false);
  const [wantPublic, setWantPublic] = useState(false);
  const [under14, setUnder14] = useState(false);
  const [saved, setSaved] = useState<Declaration | null>(null);
  const [savedAiConsent, setSavedAiConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  const publishSaved = async (id: number) => {
    try {
      setSaved(await slice3Repository.publishDeclaration(id));
      onChanged();
      return true;
    } catch {
      setUnder14(true);
      setWantPublic(false);
      setMessage('공개할 수 없어요. 만 14세 미만 계정은 비공개로만 저장돼요.');
      return false;
    }
  };
  const save = async () => {
    if (!body.trim()) return setMessage('다짐을 적어 주세요.');
    setBusy(true);
    setMessage('');
    try {
      const declaration = await slice3Repository.createDeclaration(
        kind,
        body,
        aiConsent
      );
      setSaved(declaration);
      setSavedAiConsent(aiConsent);
      if (wantPublic) await publishSaved(declaration.id);
      else onChanged();
    } catch {
      setMessage('선언을 저장하지 못했어요. 작성한 내용은 화면에 남아 있어요.');
    } finally {
      setBusy(false);
    }
  };
  const publish = async () => {
    if (!saved) return;
    setBusy(true);
    await publishSaved(saved.id);
    setBusy(false);
  };
  const evaluation = saved
    ? declarationEvaluation(saved, savedAiConsent)
    : null;

  return (
    <aside
      aria-label="내 자기선언 올리기"
      data-testid="declare-composer"
      className="border-line-line1 rounded-card p-card-pad gap-section-gap flex flex-col border bg-white"
    >
      <h2 className="font-headline2-heading text-text-main">
        내 자기선언 올리기
      </h2>
      <div
        data-testid="declare-source-slot"
        className="border-line-line2 rounded-card p-content-gap font-caption-normal text-gray-9 border border-dashed"
      >
        실전편에서 쓴 글을 가져올 수 있어요 · 준비 중
      </div>
      <div
        role="group"
        aria-label="자기선언 종류"
        className="gap-inline-gap flex flex-wrap"
      >
        {DECLARATION_KINDS.map((item) => (
          <Button
            key={item.id}
            variant={kind === item.id ? 'primary' : 'outlined'}
            size="chip"
            aria-pressed={kind === item.id}
            onClick={() => onKindChange(item.id)}
          >
            {item.label}
          </Button>
        ))}
      </div>
      <Textarea
        id="declaration-body"
        aria-label="자기선언 한 줄과 본문"
        rows={5}
        maxLength={2000}
        value={body}
        onChange={(event) => setBody(event.target.value)}
      />
      <section
        aria-label="AI 다면 평가"
        className="bg-gray-1 rounded-card p-content-gap gap-content-gap flex flex-col"
      >
        <b className="font-body2-heading text-text-main">
          AI 다면 평가 (올리기 전 미리보기)
        </b>
        <label className="font-body2-normal text-text-main min-h-touch-min flex items-center gap-3">
          <input
            type="checkbox"
            checked={aiConsent}
            onChange={(event) => setAiConsent(event.target.checked)}
          />
          다짐의 AI 보조 피드백에 동의해요. 동의하지 않아도 저장할 수 있어요.
        </label>
      </section>
      <div
        className={cn(
          'border-line-line2 rounded-card p-content-gap gap-section-gap flex items-center border',
          under14 && 'opacity-60'
        )}
      >
        <Toggle
          aria-label="커뮤니티에 공개"
          checked={wantPublic}
          disabled={under14}
          onCheckedChange={setWantPublic}
        />
        <span className="flex min-w-0 flex-col">
          <b className="font-body2-heading text-text-main">커뮤니티에 공개</b>
          <small className="font-caption-normal text-gray-9">
            {under14
              ? '만 14세 미만이라 켤 수 없어요'
              : wantPublic
                ? '켜졌어요. 익명·학년만 보여요'
                : '꺼져 있어요. 켜기 전엔 나만 봐요'}
          </small>
        </span>
      </div>
      {under14 && (
        <p
          role="status"
          className="bg-orange-1 text-orange-11 rounded-card p-content-gap font-caption-heading"
        >
          만 14세 미만은 지금 공개할 수 없어요. 나만 보기로 저장돼요.
        </p>
      )}
      <div
        data-testid="declare-week-toggle"
        className="border-line-line2 rounded-card p-content-gap gap-section-gap flex items-center border opacity-60"
      >
        <Toggle
          aria-label="이번 주 기록 함께 보이기"
          checked={false}
          disabled
          onCheckedChange={() => undefined}
        />
        <span className="flex min-w-0 flex-col">
          <b className="font-body2-heading text-text-main">
            이번 주 기록 함께 보이기
          </b>
          <small className="font-caption-normal text-gray-9">
            이번 주 기록을 읽는 API 가 아직 없어 켤 수 없어요
          </small>
        </span>
      </div>
      <section
        aria-label="공개 전 안내"
        data-testid="declare-disclosure"
        className="bg-gray-1 rounded-card p-content-gap gap-content-gap flex flex-col"
      >
        <h3 className="font-body2-heading text-text-main">
          공개하면 왜 좋은가요
        </h3>
        <ul className="font-body2-normal text-text-main gap-content-gap flex flex-col">
          <li>
            <b>남에게 보인 약속은 다시 시작할 핑계를 줄여요.</b> 한 줄이 다음
            공부의 시작점이 돼요.
          </li>
          <li>
            <b>이름·학교·성적은 보이지 않아요.</b> 언제든 나만 보기로 돌릴 수
            있어요.
          </li>
        </ul>
      </section>
      <div
        aria-label="공개될 모습 미리보기"
        data-testid="declare-preview"
        className="border-line-line1 rounded-card p-content-gap gap-content-gap flex flex-col border"
      >
        <small className="font-caption-heading text-gray-9">공개될 모습</small>
        <span className="font-caption-heading text-gray-9">
          {declarationKindLabel(kind) ?? '다짐'} · 익명
        </span>
        <q className="font-body1-heading text-text-main [quotes:none]">
          {body.trim().split(/\r?\n/)[0] || '여기에 쓴 첫 줄이 보여요'}
        </q>
      </div>
      <p className="font-caption-normal text-gray-9">
        공개하면 이름 대신 학년만 보여요. 학교·얼굴·연락처는 가려 주세요. 순위나
        점수는 만들지 않아요.
      </p>
      <Button
        onClick={save}
        isLoading={busy}
        size="cta"
      >
        {wantPublic ? '공개로 저장하기' : '비공개로 저장하기'}
      </Button>
      {saved && evaluation && (
        <div
          className="border-line-line1 rounded-card p-content-gap gap-content-gap flex flex-col border"
          data-testid="declare-saved"
        >
          <div className="gap-inline-gap flex flex-wrap">
            <StatusBadge
              variant="default"
              label="가림 미리보기"
            />
            <StatusBadge
              variant={evaluation.warning ? 'warning' : 'success'}
              label={evaluation.badge}
            />
          </div>
          <b className="font-body2-heading text-text-main">
            {evaluation.title}
          </b>
          <p className="font-caption-normal text-gray-9">
            {evaluation.description}
          </p>
          <p className="font-body2-normal text-text-main whitespace-pre-wrap">
            {saved.redactedPreview}
          </p>
          <div className="gap-content-gap flex flex-col">
            <StatusBadge
              variant={
                saved.visibility === 'PUBLIC_ANON' ? 'success' : 'default'
              }
              label={
                saved.visibility === 'PUBLIC_ANON'
                  ? '익명 공개 중'
                  : '비공개 저장'
              }
            />
            <b className="font-body2-heading text-text-main">
              커뮤니티 공개 설정
            </b>
            <p className="font-caption-normal text-gray-9">
              연락처와 이메일을 가린 미리보기만 익명으로 공개해요.
            </p>
            <Button
              onClick={publish}
              disabled={saved.visibility === 'PUBLIC_ANON'}
            >
              {saved.visibility === 'PUBLIC_ANON'
                ? '익명 공개 중'
                : '익명으로 공개하기'}
            </Button>
          </div>
        </div>
      )}
      {message && (
        <p className="font-body2-heading text-system-warning">{message}</p>
      )}
    </aside>
  );
};
